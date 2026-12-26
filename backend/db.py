from pathlib import Path
from typing import Any
import uuid
import pymysql
from pymysql.cursors import DictCursor

from config import Config
from seed_data import (
    DEFAULT_MEAL_OPTIONS,
    DEFAULT_SETTINGS,
    SEED_BILLS,
    SEED_GROUPS,
    SEED_OFFICES,
)


def get_connection(use_database: bool = True) -> pymysql.Connection:
    kwargs: dict[str, Any] = {
        "host": Config.MYSQL_HOST,
        "port": Config.MYSQL_PORT,
        "user": Config.MYSQL_USER,
        "password": Config.MYSQL_PASSWORD,
        "charset": "utf8mb4",
        "cursorclass": DictCursor,
        "autocommit": False,
    }
    if use_database:
        kwargs["database"] = Config.MYSQL_DATABASE
    return pymysql.connect(**kwargs)


def ensure_database_and_tables() -> None:
    conn = get_connection(use_database=False)
    try:
        with conn.cursor() as cur:
            cur.execute(
                f"CREATE DATABASE IF NOT EXISTS `{Config.MYSQL_DATABASE}` "
                "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
        conn.commit()
    finally:
        conn.close()

    schema_path = Path(__file__).resolve().parent / "schema.sql"
    statements = [
        stmt.strip()
        for stmt in schema_path.read_text(encoding="utf-8").split(";")
        if stmt.strip()
    ]
    conn = get_connection(use_database=True)
    try:
        with conn.cursor() as cur:
            for stmt in statements:
                cur.execute(stmt)
            # Safe forward-migration for existing installations
            cur.execute(
                """
                SELECT COLUMN_NAME
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_SCHEMA = %s AND TABLE_NAME = 'bills'
                """,
                (Config.MYSQL_DATABASE,),
            )
            existing_cols = {row["COLUMN_NAME"] for row in cur.fetchall()}
            if "ordered_by_name" not in existing_cols:
                cur.execute(
                    "ALTER TABLE bills ADD COLUMN ordered_by_name VARCHAR(255) NOT NULL DEFAULT ''"
                )
            if "ordered_by_mobile" not in existing_cols:
                cur.execute(
                    "ALTER TABLE bills ADD COLUMN ordered_by_mobile VARCHAR(60) NOT NULL DEFAULT ''"
                )
            if "order_proof_image" not in existing_cols:
                cur.execute(
                    "ALTER TABLE bills ADD COLUMN order_proof_image LONGTEXT NULL"
                )
        conn.commit()
    finally:
        conn.close()


def _upsert_group(cur: DictCursor, grp: dict[str, Any]) -> None:
    cur.execute(
        """
        INSERT INTO office_groups (
          id, name, company_name, prefix, default_food_price,
          description, is_active, created_at, updated_at
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
        ON DUPLICATE KEY UPDATE
          name = VALUES(name),
          company_name = VALUES(company_name),
          prefix = VALUES(prefix),
          default_food_price = VALUES(default_food_price),
          description = VALUES(description),
          is_active = VALUES(is_active),
          updated_at = VALUES(updated_at)
        """,
        (
            grp["id"],
            grp["name"],
            grp["companyName"],
            grp["prefix"],
            float(grp.get("defaultFoodPrice", 85)),
            grp.get("description", ""),
            1 if grp.get("isActive", True) else 0,
            grp["createdAt"],
            grp["updatedAt"],
        ),
    )


def _upsert_office(cur: DictCursor, off: dict[str, Any]) -> None:
    cur.execute(
        """
        INSERT INTO offices (
          id, group_id, group_name, company_name, name, prefix, food_price,
          contact_person, phone, email, address, pan, gstin,
          default_tiffin_estimate, notes, is_active, created_at, updated_at
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        ON DUPLICATE KEY UPDATE
          group_id = VALUES(group_id),
          group_name = VALUES(group_name),
          company_name = VALUES(company_name),
          name = VALUES(name),
          prefix = VALUES(prefix),
          food_price = VALUES(food_price),
          contact_person = VALUES(contact_person),
          phone = VALUES(phone),
          email = VALUES(email),
          address = VALUES(address),
          pan = VALUES(pan),
          gstin = VALUES(gstin),
          default_tiffin_estimate = VALUES(default_tiffin_estimate),
          notes = VALUES(notes),
          is_active = VALUES(is_active),
          updated_at = VALUES(updated_at)
        """,
        (
            off["id"],
            off.get("groupId") or None,
            off.get("groupName", ""),
            off.get("companyName", ""),
            off["name"],
            off["prefix"],
            float(off.get("foodPrice", 85)),
            off.get("contactPerson", ""),
            off.get("phone", ""),
            off.get("email", ""),
            off.get("address", ""),
            off.get("pan", ""),
            off.get("gstin", ""),
            int(off.get("defaultTiffinEstimate", 14)),
            off.get("notes", ""),
            1 if off.get("isActive", True) else 0,
            off["createdAt"],
            off["updatedAt"],
        ),
    )


def _upsert_meal_option(cur: DictCursor, opt: dict[str, Any]) -> None:
    cur.execute(
        """
        INSERT INTO meal_options (
          id, name, description, default_price, category, is_active, sort_order
        ) VALUES (%s, %s, %s, %s, %s, %s, %s)
        ON DUPLICATE KEY UPDATE
          name = VALUES(name),
          description = VALUES(description),
          default_price = VALUES(default_price),
          category = VALUES(category),
          is_active = VALUES(is_active),
          sort_order = VALUES(sort_order)
        """,
        (
            opt["id"],
            opt["name"],
            opt.get("description", ""),
            float(opt.get("defaultPrice", 0)),
            opt.get("category", "meal"),
            1 if opt.get("isActive", True) else 0,
            int(opt.get("sortOrder", 0)),
        ),
    )


def _upsert_settings(cur: DictCursor, s: dict[str, Any]) -> None:
    cur.execute(
        """
        INSERT INTO business_settings (
          id, business_name, tagline, phone, email, address, pan, gstin,
          upi_id, bank_details, currency_symbol, default_payment_terms_days,
          invoice_footer_note, show_stamp_on_bills, custom_stamp_data_url,
          show_signature_on_bills, custom_signature_data_url
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        ON DUPLICATE KEY UPDATE
          business_name = VALUES(business_name),
          tagline = VALUES(tagline),
          phone = VALUES(phone),
          email = VALUES(email),
          address = VALUES(address),
          pan = VALUES(pan),
          gstin = VALUES(gstin),
          upi_id = VALUES(upi_id),
          bank_details = VALUES(bank_details),
          currency_symbol = VALUES(currency_symbol),
          default_payment_terms_days = VALUES(default_payment_terms_days),
          invoice_footer_note = VALUES(invoice_footer_note),
          show_stamp_on_bills = VALUES(show_stamp_on_bills),
          custom_stamp_data_url = VALUES(custom_stamp_data_url),
          show_signature_on_bills = VALUES(show_signature_on_bills),
          custom_signature_data_url = VALUES(custom_signature_data_url)
        """,
        (
            s.get("id", "main"),
            s["businessName"],
            s.get("tagline", ""),
            s.get("phone", ""),
            s.get("email", ""),
            s.get("address", ""),
            s.get("pan", ""),
            s.get("gstin", ""),
            s.get("upiId", ""),
            s.get("bankDetails", ""),
            s.get("currencySymbol", "₹"),
            int(s.get("defaultPaymentTermsDays", 10)),
            s.get("invoiceFooterNote", ""),
            1 if s.get("showStampOnBills", True) else 0,
            s.get("customStampDataUrl"),
            1 if s.get("showSignatureOnBills", True) else 0,
            s.get("customSignatureDataUrl"),
        ),
    )


def _upsert_bill(cur: DictCursor, bill: dict[str, Any]) -> None:
    cur.execute(
        """
        INSERT INTO bills (
          id, office_id, group_name_snapshot, company_name_snapshot,
          office_name_snapshot, office_prefix, bill_month, bill_year,
          sequence_count, invoice_number, issue_date, due_date,
          period_start, period_end, delivery_charge, discount_amount,
          tax_percent, manual_total_override, amount_paid, status, notes,
          ordered_by_name, ordered_by_mobile, order_proof_image,
          created_at, updated_at
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        ON DUPLICATE KEY UPDATE
          office_id = VALUES(office_id),
          group_name_snapshot = VALUES(group_name_snapshot),
          company_name_snapshot = VALUES(company_name_snapshot),
          office_name_snapshot = VALUES(office_name_snapshot),
          office_prefix = VALUES(office_prefix),
          bill_month = VALUES(bill_month),
          bill_year = VALUES(bill_year),
          sequence_count = VALUES(sequence_count),
          invoice_number = VALUES(invoice_number),
          issue_date = VALUES(issue_date),
          due_date = VALUES(due_date),
          period_start = VALUES(period_start),
          period_end = VALUES(period_end),
          delivery_charge = VALUES(delivery_charge),
          discount_amount = VALUES(discount_amount),
          tax_percent = VALUES(tax_percent),
          manual_total_override = VALUES(manual_total_override),
          amount_paid = VALUES(amount_paid),
          status = VALUES(status),
          notes = VALUES(notes),
          ordered_by_name = VALUES(ordered_by_name),
          ordered_by_mobile = VALUES(ordered_by_mobile),
          order_proof_image = VALUES(order_proof_image),
          updated_at = VALUES(updated_at)
        """,
        (
            bill["id"],
            bill["officeId"],
            bill.get("groupNameSnapshot", ""),
            bill.get("companyNameSnapshot", ""),
            bill["officeNameSnapshot"],
            bill["officePrefix"],
            int(bill["billMonth"]),
            int(bill["billYear"]),
            int(bill["sequenceCount"]),
            bill["invoiceNumber"],
            bill["issueDate"],
            bill["dueDate"],
            bill["periodStart"],
            bill["periodEnd"],
            float(bill.get("deliveryCharge", 0)),
            float(bill.get("discountAmount", 0)),
            float(bill.get("taxPercent", 0)),
            (
                float(bill["manualTotalOverride"])
                if bill.get("manualTotalOverride") is not None
                else None
            ),
            float(bill.get("amountPaid", 0)),
            bill.get("status", "sent"),
            bill.get("notes", ""),
            bill.get("orderedByName", "") or "",
            bill.get("orderedByMobile", "") or "",
            bill.get("orderProofImageDataUrl") or None,
            bill["createdAt"],
            bill["updatedAt"],
        ),
    )

    cur.execute("DELETE FROM bill_items WHERE bill_id = %s", (bill["id"],))
    for idx, item in enumerate(bill.get("items", [])):
        unique_item_id = f"{bill['id']}-{idx}-{uuid.uuid4().hex[:6]}"[:64]
        cur.execute(
            """
            INSERT INTO bill_items (
              id, bill_id, meal_option_id, label, quantity, unit_price,
              delivery_date, notes, sort_order
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                unique_item_id,
                bill["id"],
                item["mealOptionId"],
                item["label"],
                int(item.get("quantity", 0)),
                float(item.get("unitPrice", 0)),
                item.get("deliveryDate") or None,
                item.get("notes", ""),
                idx,
            ),
        )


def seed_initial_data(force_reset: bool = False) -> None:
    conn = get_connection(use_database=True)
    try:
        with conn.cursor() as cur:
            if force_reset:
                cur.execute("DELETE FROM payment_transactions")
                cur.execute("DELETE FROM bill_items")
                cur.execute("DELETE FROM bills")
                cur.execute("DELETE FROM offices")
                cur.execute("DELETE FROM office_groups")
                cur.execute("DELETE FROM meal_options")
                cur.execute("DELETE FROM business_settings")

            cur.execute("SELECT COUNT(*) AS cnt FROM meal_options")
            if cur.fetchone()["cnt"] == 0:
                for opt in DEFAULT_MEAL_OPTIONS:
                    _upsert_meal_option(cur, opt)

            cur.execute("SELECT COUNT(*) AS cnt FROM business_settings")
            if cur.fetchone()["cnt"] == 0:
                _upsert_settings(cur, DEFAULT_SETTINGS)

            cur.execute("SELECT COUNT(*) AS cnt FROM office_groups")
            if cur.fetchone()["cnt"] == 0:
                for grp in SEED_GROUPS:
                    _upsert_group(cur, grp)

            cur.execute("SELECT COUNT(*) AS cnt FROM offices")
            if cur.fetchone()["cnt"] == 0:
                for off in SEED_OFFICES:
                    _upsert_office(cur, off)

            cur.execute("SELECT COUNT(*) AS cnt FROM bills")
            if cur.fetchone()["cnt"] == 0:
                for bill in SEED_BILLS:
                    _upsert_bill(cur, bill)

        conn.commit()
    finally:
        conn.close()


def _row_to_group(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "companyName": row["company_name"],
        "prefix": row["prefix"],
        "defaultFoodPrice": float(row["default_food_price"]),
        "description": row["description"] or "",
        "isActive": bool(row["is_active"]),
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def _row_to_office(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "groupId": row["group_id"] or "",
        "groupName": row["group_name"] or "",
        "companyName": row["company_name"] or "",
        "name": row["name"],
        "prefix": row["prefix"],
        "foodPrice": float(row["food_price"]),
        "contactPerson": row["contact_person"] or "",
        "phone": row["phone"] or "",
        "email": row["email"] or "",
        "address": row["address"] or "",
        "pan": row["pan"] or "",
        "gstin": row["gstin"] or "",
        "defaultTiffinEstimate": int(row["default_tiffin_estimate"] or 0),
        "notes": row["notes"] or "",
        "isActive": bool(row["is_active"]),
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def _row_to_meal_option(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "description": row["description"] or "",
        "defaultPrice": float(row["default_price"]),
        "category": row["category"],
        "isActive": bool(row["is_active"]),
        "sortOrder": int(row["sort_order"] or 0),
    }


def _row_to_settings(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "businessName": row["business_name"],
        "tagline": row["tagline"] or "",
        "phone": row["phone"] or "",
        "email": row["email"] or "",
        "address": row["address"] or "",
        "pan": row["pan"] or "",
        "gstin": row["gstin"] or "",
        "upiId": row["upi_id"] or "",
        "bankDetails": row["bank_details"] or "",
        "currencySymbol": row["currency_symbol"] or "₹",
        "defaultPaymentTermsDays": int(row["default_payment_terms_days"] or 10),
        "invoiceFooterNote": row["invoice_footer_note"] or "",
        "showStampOnBills": bool(row["show_stamp_on_bills"]),
        "customStampDataUrl": row["custom_stamp_data_url"],
        "showSignatureOnBills": bool(row["show_signature_on_bills"]),
        "customSignatureDataUrl": row["custom_signature_data_url"],
    }


def _row_to_transaction(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "billId": row["bill_id"],
        "officeId": row["office_id"] or "",
        "invoiceNumber": row["invoice_number"],
        "groupName": row["group_name"] or "",
        "officeName": row["office_name"] or "",
        "amount": float(row["amount"] or 0),
        "paymentDate": row["payment_date"],
        "paymentMode": row["payment_mode"] or "UPI",
        "referenceNo": row["reference_no"] or "",
        "paymentType": row["payment_type"] or "part",
        "notes": row["notes"] or "",
        "createdAt": row["created_at"],
    }


def _compute_bill_final_total(cur: DictCursor, bill_row: dict[str, Any]) -> float:
    if bill_row["manual_total_override"] is not None:
        return max(0.0, float(bill_row["manual_total_override"]))
    cur.execute(
        "SELECT quantity, unit_price FROM bill_items WHERE bill_id = %s",
        (bill_row["id"],),
    )
    subtotal = sum(
        max(0, int(r["quantity"] or 0)) * max(0.0, float(r["unit_price"] or 0))
        for r in cur.fetchall()
    )
    delivery = max(0.0, float(bill_row["delivery_charge"] or 0))
    discount = max(0.0, float(bill_row["discount_amount"] or 0))
    base = max(0.0, subtotal + delivery - discount)
    tax_rate = max(0.0, float(bill_row["tax_percent"] or 0))
    tax_amount = round((base * tax_rate) / 100.0)
    return max(0.0, base + tax_amount)


def create_payment_transaction(
    tx: dict[str, Any],
    override_bill_paid: float | None = None,
    override_bill_status: str | None = None,
) -> dict[str, Any]:
    conn = get_connection(use_database=True)
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM bills WHERE id = %s", (tx["billId"],))
            bill_row = cur.fetchone()
            if not bill_row:
                raise ValueError(f"Bill not found: {tx['billId']}")

            final_total = _compute_bill_final_total(cur, bill_row)
            current_paid = max(0.0, float(bill_row["amount_paid"] or 0))
            tx_amount = float(tx.get("amount", 0))

            if override_bill_paid is not None:
                new_paid = max(0.0, float(override_bill_paid))
            else:
                new_paid = max(0.0, current_paid + tx_amount)

            if override_bill_status:
                new_status = override_bill_status
            elif new_paid >= final_total and final_total > 0:
                new_status = "paid"
            elif new_paid > 0:
                new_status = "partial"
            else:
                new_status = "sent"

            if not tx.get("paymentType"):
                if new_paid >= final_total and final_total > 0:
                    tx["paymentType"] = "full"
                else:
                    tx["paymentType"] = "part"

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
                    tx.get("officeId") or bill_row["office_id"],
                    tx.get("invoiceNumber") or bill_row["invoice_number"],
                    tx.get("groupName") or bill_row["group_name_snapshot"] or "",
                    tx.get("officeName") or bill_row["office_name_snapshot"],
                    tx_amount,
                    tx["paymentDate"],
                    tx.get("paymentMode", "UPI"),
                    tx.get("referenceNo", ""),
                    tx.get("paymentType", "part"),
                    tx.get("notes", ""),
                    tx["createdAt"],
                ),
            )

            now_iso = tx["createdAt"]
            cur.execute(
                """
                UPDATE bills
                SET amount_paid = %s, status = %s, updated_at = %s
                WHERE id = %s
                """,
                (new_paid, new_status, now_iso, bill_row["id"]),
            )
        conn.commit()
        return {
            "transaction": tx,
            "billId": tx["billId"],
            "amountPaid": new_paid,
            "status": new_status,
            "updatedAt": tx["createdAt"],
        }
    finally:
        conn.close()


def delete_payment_transaction(tx_id: str) -> dict[str, Any]:
    conn = get_connection(use_database=True)
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT * FROM payment_transactions WHERE id = %s", (tx_id,)
            )
            tx_row = cur.fetchone()
            if not tx_row:
                return {"deleted": tx_id, "billUpdated": None}

            bill_id = tx_row["bill_id"]
            tx_amount = float(tx_row["amount"] or 0)
            cur.execute("DELETE FROM payment_transactions WHERE id = %s", (tx_id,))

            cur.execute("SELECT * FROM bills WHERE id = %s", (bill_id,))
            bill_row = cur.fetchone()
            bill_update = None
            if bill_row:
                final_total = _compute_bill_final_total(cur, bill_row)
                current_paid = float(bill_row["amount_paid"] or 0)
                new_paid = max(0.0, current_paid - tx_amount)
                if new_paid >= final_total and final_total > 0:
                    new_status = "paid"
                elif new_paid > 0:
                    new_status = "partial"
                else:
                    new_status = "sent"
                cur.execute(
                    "UPDATE bills SET amount_paid = %s, status = %s WHERE id = %s",
                    (new_paid, new_status, bill_id),
                )
                bill_update = {
                    "billId": bill_id,
                    "amountPaid": new_paid,
                    "status": new_status,
                }
        conn.commit()
        return {"deleted": tx_id, "billUpdated": bill_update}
    finally:
        conn.close()


def fetch_snapshot() -> dict[str, Any]:
    conn = get_connection(use_database=True)
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM office_groups ORDER BY name ASC")
            groups = [_row_to_group(r) for r in cur.fetchall()]

            cur.execute(
                "SELECT * FROM offices ORDER BY group_name ASC, name ASC"
            )
            offices = [_row_to_office(r) for r in cur.fetchall()]

            cur.execute("SELECT * FROM meal_options ORDER BY sort_order ASC")
            meal_options = [_row_to_meal_option(r) for r in cur.fetchall()]

            cur.execute("SELECT * FROM bills ORDER BY created_at DESC")
            bill_rows = cur.fetchall()

            cur.execute("SELECT * FROM bill_items ORDER BY sort_order ASC")
            item_rows = cur.fetchall()

            items_by_bill: dict[str, list[dict[str, Any]]] = {}
            for ir in item_rows:
                item_obj: dict[str, Any] = {
                    "id": ir["id"],
                    "mealOptionId": ir["meal_option_id"],
                    "label": ir["label"],
                    "quantity": int(ir["quantity"] or 0),
                    "unitPrice": float(ir["unit_price"] or 0),
                }
                if ir["delivery_date"]:
                    item_obj["deliveryDate"] = ir["delivery_date"]
                if ir["notes"]:
                    item_obj["notes"] = ir["notes"]
                items_by_bill.setdefault(ir["bill_id"], []).append(item_obj)

            bills = []
            for br in bill_rows:
                bills.append(
                    {
                        "id": br["id"],
                        "officeId": br["office_id"],
                        "groupNameSnapshot": br["group_name_snapshot"] or "",
                        "companyNameSnapshot": br["company_name_snapshot"] or "",
                        "officeNameSnapshot": br["office_name_snapshot"],
                        "officePrefix": br["office_prefix"],
                        "billMonth": int(br["bill_month"]),
                        "billYear": int(br["bill_year"]),
                        "sequenceCount": int(br["sequence_count"]),
                        "invoiceNumber": br["invoice_number"],
                        "issueDate": br["issue_date"],
                        "dueDate": br["due_date"],
                        "periodStart": br["period_start"],
                        "periodEnd": br["period_end"],
                        "items": items_by_bill.get(br["id"], []),
                        "deliveryCharge": float(br["delivery_charge"] or 0),
                        "discountAmount": float(br["discount_amount"] or 0),
                        "taxPercent": float(br["tax_percent"] or 0),
                        "manualTotalOverride": (
                            float(br["manual_total_override"])
                            if br["manual_total_override"] is not None
                            else None
                        ),
                        "amountPaid": float(br["amount_paid"] or 0),
                        "status": br["status"],
                        "notes": br["notes"] or "",
                        "orderedByName": br.get("ordered_by_name") or "",
                        "orderedByMobile": br.get("ordered_by_mobile") or "",
                        "orderProofImageDataUrl": br.get("order_proof_image"),
                        "createdAt": br["created_at"],
                        "updatedAt": br["updated_at"],
                    }
                )

            cur.execute(
                "SELECT * FROM payment_transactions ORDER BY payment_date DESC, created_at DESC"
            )
            transactions = [_row_to_transaction(r) for r in cur.fetchall()]

            cur.execute("SELECT * FROM business_settings WHERE id = 'main'")
            settings_row = cur.fetchone()
            settings = (
                _row_to_settings(settings_row)
                if settings_row
                else dict(DEFAULT_SETTINGS)
            )

        return {
            "groups": groups,
            "offices": offices,
            "mealOptions": meal_options,
            "bills": bills,
            "transactions": transactions,
            "settings": settings,
        }
    finally:
        conn.close()
