from datetime import datetime, timezone
from flask import Flask, jsonify, request
from flask_cors import CORS

from config import Config
from db import (
    _row_to_transaction,
    _upsert_bill,
    _upsert_group,
    _upsert_meal_option,
    _upsert_office,
    _upsert_settings,
    create_payment_transaction,
    delete_payment_transaction,
    ensure_database_and_tables,
    fetch_snapshot,
    get_connection,
    seed_initial_data,
)

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})

_db_initialized = False


def init_once() -> None:
    global _db_initialized
    if _db_initialized:
        return
    ensure_database_and_tables()
    seed_initial_data(force_reset=False)
    _db_initialized = True


@app.before_request
def _ensure_ready():
    if request.path.startswith("/api/") and request.path != "/api/health":
        init_once()


@app.errorhandler(Exception)
def handle_unexpected_error(exc: Exception):
    return jsonify({"error": str(exc)}), 500


@app.get("/api/health")
def health():
    try:
        init_once()
        conn = get_connection(use_database=True)
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT 1 AS ok")
                cur.fetchone()
        finally:
            conn.close()
        return jsonify(
            {
                "status": "ok",
                "database": Config.MYSQL_DATABASE,
                "host": Config.MYSQL_HOST,
                "port": Config.MYSQL_PORT,
            }
        )
    except Exception as exc:
        return jsonify({"status": "error", "error": str(exc)}), 500


@app.get("/api/bootstrap")
def bootstrap():
    return jsonify(fetch_snapshot())


# --- Office Groups ---
@app.post("/api/groups")
@app.put("/api/groups/<group_id>")
def save_group(group_id: str | None = None):
    import pymysql

    payload = request.get_json(force=True)
    if group_id:
        payload["id"] = group_id
    conn = get_connection(use_database=True)
    try:
        with conn.cursor() as cur:
            _upsert_group(cur, payload)
            cur.execute(
                "UPDATE offices SET group_name = %s WHERE group_id = %s",
                (payload.get("name", ""), payload["id"]),
            )
        conn.commit()
        return jsonify(payload)
    except pymysql.err.IntegrityError:
        conn.rollback()
        return (
            jsonify(
                {
                    "error": f"A group named '{payload.get('name', '')}' already exists."
                }
            ),
            409,
        )
    finally:
        conn.close()


@app.delete("/api/groups/<group_id>")
def delete_group(group_id: str):
    conn = get_connection(use_database=True)
    try:
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE offices SET group_name = '' WHERE group_id = %s",
                (group_id,),
            )
            cur.execute("DELETE FROM office_groups WHERE id = %s", (group_id,))
        conn.commit()
        return jsonify({"deleted": group_id})
    finally:
        conn.close()


# --- Offices / Branches ---
@app.post("/api/offices")
@app.put("/api/offices/<office_id>")
def save_office(office_id: str | None = None):
    payload = request.get_json(force=True)
    if office_id:
        payload["id"] = office_id
    conn = get_connection(use_database=True)
    try:
        with conn.cursor() as cur:
            _upsert_office(cur, payload)
        conn.commit()
        return jsonify(payload)
    finally:
        conn.close()


@app.delete("/api/offices/<office_id>")
def delete_office(office_id: str):
    conn = get_connection(use_database=True)
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM offices WHERE id = %s", (office_id,))
        conn.commit()
        return jsonify({"deleted": office_id})
    finally:
        conn.close()


# --- Meal Options ---
@app.put("/api/meal-options")
def save_meal_options():
    payload = request.get_json(force=True)
    options = payload if isinstance(payload, list) else payload.get("options", [])
    conn = get_connection(use_database=True)
    try:
        with conn.cursor() as cur:
            for opt in options:
                _upsert_meal_option(cur, opt)
        conn.commit()
        return jsonify(options)
    finally:
        conn.close()


# --- Bills ---
@app.post("/api/bills")
@app.put("/api/bills/<bill_id>")
def save_bill(bill_id: str | None = None):
    payload = request.get_json(force=True)
    if bill_id:
        payload["id"] = bill_id
    conn = get_connection(use_database=True)
    try:
        with conn.cursor() as cur:
            _upsert_bill(cur, payload)
        conn.commit()
        return jsonify(payload)
    finally:
        conn.close()


@app.patch("/api/bills/<bill_id>/payment")
def update_bill_payment(bill_id: str):
    payload = request.get_json(force=True)
    now_iso = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
    conn = get_connection(use_database=True)
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE bills
                SET amount_paid = %s, status = %s, updated_at = %s
                WHERE id = %s
                """,
                (
                    float(payload.get("amountPaid", 0)),
                    payload.get("status", "sent"),
                    now_iso,
                    bill_id,
                ),
            )
        conn.commit()
        return jsonify({"id": bill_id, "updatedAt": now_iso})
    finally:
        conn.close()


@app.delete("/api/bills/<bill_id>")
def delete_bill(bill_id: str):
    conn = get_connection(use_database=True)
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM bills WHERE id = %s", (bill_id,))
        conn.commit()
        return jsonify({"deleted": bill_id})
    finally:
        conn.close()


# --- Payment Transactions (Full & Part Payments) ---
@app.get("/api/transactions")
def list_transactions():
    conn = get_connection(use_database=True)
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT * FROM payment_transactions ORDER BY payment_date DESC, created_at DESC"
            )
            return jsonify([_row_to_transaction(r) for r in cur.fetchall()])
    finally:
        conn.close()


@app.post("/api/transactions")
def add_transaction():
    payload = request.get_json(force=True)
    override_paid = payload.pop("overrideBillPaid", None)
    override_status = payload.pop("overrideBillStatus", None)
    result = create_payment_transaction(
        payload,
        override_bill_paid=override_paid,
        override_bill_status=override_status,
    )
    return jsonify(result)


@app.delete("/api/transactions/<tx_id>")
def remove_transaction(tx_id: str):
    return jsonify(delete_payment_transaction(tx_id))


# --- Business Settings ---
@app.put("/api/settings")
def save_settings():
    payload = request.get_json(force=True)
    payload["id"] = "main"
    conn = get_connection(use_database=True)
    try:
        with conn.cursor() as cur:
            _upsert_settings(cur, payload)
        conn.commit()
        return jsonify(payload)
    finally:
        conn.close()


# --- Reset Demo Data ---
@app.post("/api/demo/reset")
def reset_demo():
    seed_initial_data(force_reset=True)
    return jsonify(fetch_snapshot())


if __name__ == "__main__":
    import pymysql

    try:
        init_once()
    except pymysql.err.OperationalError as exc:
        print("\n[Cafe 1B POS] Could not connect to MySQL:")
        print(f"  Host: {Config.MYSQL_HOST}:{Config.MYSQL_PORT}  User: {Config.MYSQL_USER}")
        print(f"  Error: {exc}")
        print("\nFix:")
        print("  1. Copy backend/.env.example to backend/.env")
        print("  2. Set MYSQL_PASSWORD=<your_mysql_password> (and MYSQL_PORT if different)")
        print("  3. Run: python backend/app.py\n")
        raise SystemExit(1)

    app.run(host=Config.FLASK_HOST, port=Config.FLASK_PORT, debug=True)
