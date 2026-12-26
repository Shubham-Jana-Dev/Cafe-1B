import json
import sys
from pathlib import Path

from db import (
    _upsert_bill,
    _upsert_group,
    _upsert_meal_option,
    _upsert_office,
    _upsert_settings,
    ensure_database_and_tables,
    get_connection,
)


def import_from_json(json_path: Path) -> None:
    if not json_path.exists():
        raise FileNotFoundError(f"Backup file not found: {json_path}")

    data = json.loads(json_path.read_text(encoding="utf-8"))
    ensure_database_and_tables()

    conn = get_connection(use_database=True)
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM payment_transactions")
            cur.execute("DELETE FROM bill_items")
            cur.execute("DELETE FROM bills")
            cur.execute("DELETE FROM offices")
            cur.execute("DELETE FROM office_groups")
            cur.execute("DELETE FROM meal_options")
            cur.execute("DELETE FROM business_settings")

            for grp in data.get("groups", []):
                _upsert_group(cur, grp)
            for off in data.get("offices", []):
                _upsert_office(cur, off)
            for opt in data.get("mealOptions", []):
                _upsert_meal_option(cur, opt)
            for bill in data.get("bills", []):
                _upsert_bill(cur, bill)
            for tx in data.get("transactions", []):
                cur.execute(
                    """
                    INSERT INTO payment_transactions (
                      id, bill_id, office_id, invoice_number, group_name, office_name,
                      amount, payment_date, payment_mode, reference_no, payment_type,
                      notes, created_at
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """,
                    (
                        tx["id"],
                        tx["billId"],
                        tx.get("officeId", ""),
                        tx["invoiceNumber"],
                        tx.get("groupName", ""),
                        tx.get("officeName", ""),
                        float(tx.get("amount", 0)),
                        tx["paymentDate"],
                        tx.get("paymentMode", "UPI"),
                        tx.get("referenceNo", ""),
                        tx.get("paymentType", "part"),
                        tx.get("notes", ""),
                        tx["createdAt"],
                    ),
                )
            if data.get("settings"):
                _upsert_settings(cur, data["settings"])

        conn.commit()
        print(
            f"Restored from {json_path.name}: "
            f"groups={len(data.get('groups', []))}, "
            f"branches={len(data.get('offices', []))}, "
            f"meals={len(data.get('mealOptions', []))}, "
            f"bills={len(data.get('bills', []))}, "
            f"transactions={len(data.get('transactions', []))}"
        )
    finally:
        conn.close()


if __name__ == "__main__":
    default_path = (
        Path(__file__).resolve().parent.parent
        / "exports"
        / "cafe_1b_pos_backup.json"
    )
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else default_path
    import_from_json(target)
