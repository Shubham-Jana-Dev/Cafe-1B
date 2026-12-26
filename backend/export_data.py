import csv
import json
import os
import shutil
import subprocess
from datetime import datetime
from pathlib import Path
from typing import Any

from config import Config
from db import fetch_snapshot, get_connection

TABLE_EXPORT_ORDER = [
    "office_groups",
    "offices",
    "meal_options",
    "bills",
    "bill_items",
    "payment_transactions",
    "business_settings",
]


def _sql_literal(conn: Any, value: Any) -> str:
    if value is None:
        return "NULL"
    if isinstance(value, bool):
        return "1" if value else "0"
    if isinstance(value, (int, float)):
        return str(value)
    return conn.escape(str(value))


def _export_sql_with_python(output_sql: Path) -> None:
    conn = get_connection(use_database=True)
    lines: list[str] = [
        f"-- Cafe 1B POS MySQL Export ({datetime.now().isoformat()})",
        f"CREATE DATABASE IF NOT EXISTS `{Config.MYSQL_DATABASE}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;",
        f"USE `{Config.MYSQL_DATABASE}`;",
        "SET FOREIGN_KEY_CHECKS=0;",
        "",
    ]
    try:
        with conn.cursor() as cur:
            for table in TABLE_EXPORT_ORDER:
                cur.execute(f"SHOW CREATE TABLE `{table}`")
                create_row = cur.fetchone()
                create_sql = create_row["Create Table"]
                lines.append(f"DROP TABLE IF EXISTS `{table}`;")
                lines.append(f"{create_sql};")

                cur.execute(f"SELECT * FROM `{table}`")
                rows = cur.fetchall()
                if rows:
                    cols = list(rows[0].keys())
                    col_sql = ", ".join(f"`{c}`" for c in cols)
                    for r in rows:
                        vals_sql = ", ".join(_sql_literal(conn, r[c]) for c in cols)
                        lines.append(
                            f"INSERT INTO `{table}` ({col_sql}) VALUES ({vals_sql});"
                        )
                lines.append("")
        lines.append("SET FOREIGN_KEY_CHECKS=1;")
    finally:
        conn.close()

    output_sql.write_text("\n".join(lines), encoding="utf-8")


def _export_sql(output_sql: Path) -> str:
    mysqldump_bin = shutil.which("mysqldump") or (
        r"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqldump.exe"
        if Path(r"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqldump.exe").exists()
        else None
    )
    if mysqldump_bin:
        env = os.environ.copy()
        if Config.MYSQL_PASSWORD:
            env["MYSQL_PWD"] = Config.MYSQL_PASSWORD
        cmd = [
            mysqldump_bin,
            f"--host={Config.MYSQL_HOST}",
            f"--port={Config.MYSQL_PORT}",
            f"--user={Config.MYSQL_USER}",
            "--databases",
            Config.MYSQL_DATABASE,
            "--single-transaction",
            "--routines",
            "--triggers",
            "--default-character-set=utf8mb4",
            f"--result-file={output_sql}",
        ]
        res = subprocess.run(cmd, env=env, capture_output=True, text=True)
        if res.returncode == 0 and output_sql.exists() and output_sql.stat().st_size > 0:
            return "mysqldump"

    _export_sql_with_python(output_sql)
    return "python-pymysql"


def _write_csv(path: Path, headers: list[str], rows: list[list[Any]]) -> None:
    with path.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(headers)
        writer.writerows(rows)


def export_all() -> Path:
    root_dir = Path(__file__).resolve().parent.parent
    exports_dir = root_dir / "exports"
    csv_dir = exports_dir / "csv"
    exports_dir.mkdir(parents=True, exist_ok=True)
    csv_dir.mkdir(parents=True, exist_ok=True)

    # 1. SQL dump
    sql_path = exports_dir / "cafe_1b_pos_backup.sql"
    sql_method = _export_sql(sql_path)

    # 2. Full JSON snapshot
    snapshot = fetch_snapshot()
    json_path = exports_dir / "cafe_1b_pos_backup.json"
    json_path.write_text(
        json.dumps(snapshot, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    # 3. Individual CSV tables
    _write_csv(
        csv_dir / "office_groups.csv",
        ["id", "name", "companyName", "prefix", "defaultFoodPrice", "description"],
        [
            [
                g["id"],
                g["name"],
                g["companyName"],
                g["prefix"],
                g["defaultFoodPrice"],
                g["description"],
            ]
            for g in snapshot["groups"]
        ],
    )

    _write_csv(
        csv_dir / "branches.csv",
        [
            "id",
            "groupId",
            "groupName",
            "companyName",
            "branchName",
            "prefix",
            "foodPrice",
            "address",
            "contactPerson",
            "phone",
            "email",
        ],
        [
            [
                o["id"],
                o.get("groupId", ""),
                o.get("groupName", ""),
                o.get("companyName", ""),
                o["name"],
                o["prefix"],
                o["foodPrice"],
                o["address"],
                o["contactPerson"],
                o["phone"],
                o["email"],
            ]
            for o in snapshot["offices"]
        ],
    )

    _write_csv(
        csv_dir / "meal_options.csv",
        ["id", "name", "description", "defaultPrice", "category", "isActive"],
        [
            [
                m["id"],
                m["name"],
                m["description"],
                m["defaultPrice"],
                m["category"],
                m["isActive"],
            ]
            for m in snapshot["mealOptions"]
        ],
    )

    _write_csv(
        csv_dir / "bills.csv",
        [
            "id",
            "invoiceNumber",
            "groupName",
            "companyName",
            "branchName",
            "issueDate",
            "dueDate",
            "periodStart",
            "periodEnd",
            "deliveryCharge",
            "discountAmount",
            "taxPercent",
            "manualTotalOverride",
            "amountPaid",
            "status",
            "notes",
        ],
        [
            [
                b["id"],
                b["invoiceNumber"],
                b.get("groupNameSnapshot", ""),
                b.get("companyNameSnapshot", ""),
                b["officeNameSnapshot"],
                b["issueDate"],
                b["dueDate"],
                b["periodStart"],
                b["periodEnd"],
                b["deliveryCharge"],
                b["discountAmount"],
                b["taxPercent"],
                b["manualTotalOverride"],
                b["amountPaid"],
                b["status"],
                b["notes"],
            ]
            for b in snapshot["bills"]
        ],
    )

    bill_items_rows: list[list[Any]] = []
    for b in snapshot["bills"]:
        for it in b["items"]:
            bill_items_rows.append(
                [
                    it["id"],
                    b["id"],
                    b["invoiceNumber"],
                    b["officeNameSnapshot"],
                    it.get("deliveryDate", ""),
                    it["label"],
                    it["quantity"],
                    it["unitPrice"],
                    it["quantity"] * it["unitPrice"],
                ]
            )
    _write_csv(
        csv_dir / "bill_items.csv",
        [
            "id",
            "billId",
            "invoiceNumber",
            "branchName",
            "deliveryDate",
            "label",
            "quantity",
            "unitPrice",
            "lineAmount",
        ],
        bill_items_rows,
    )

    _write_csv(
        csv_dir / "payment_transactions.csv",
        [
            "id",
            "billId",
            "invoiceNumber",
            "groupName",
            "branchName",
            "paymentDate",
            "paymentType",
            "paymentMode",
            "referenceNo",
            "amount",
            "notes",
        ],
        [
            [
                t["id"],
                t["billId"],
                t["invoiceNumber"],
                t["groupName"],
                t["officeName"],
                t["paymentDate"],
                t["paymentType"],
                t["paymentMode"],
                t["referenceNo"],
                t["amount"],
                t["notes"],
            ]
            for t in snapshot["transactions"]
        ],
    )

    # 4. Import guide for the other system
    guide_path = exports_dir / "IMPORT_INSTRUCTIONS.md"
    guide_path.write_text(
        "\n".join(
            [
                "# Cafe 1B POS — Data Export & Migration Guide",
                "",
                f"Exported on: `{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}`",
                "",
                "## Contents",
                "- `cafe_1b_pos_backup.sql`: Full MySQL database dump (schema + all data).",
                "- `cafe_1b_pos_backup.json`: Full JSON backup of groups, branches, meal options, bills, transactions, and settings.",
                "- `csv/`: Individual CSV spreadsheets for Excel or BI tools.",
                "",
                "## How to Restore on Your Other System",
                "",
                "### Option A: Using Python Import Script (Recommended)",
                "1. Copy the project and `exports/cafe_1b_pos_backup.json` to your other system.",
                "2. Configure `backend/.env` with that machine's MySQL credentials.",
                "3. Run:",
                "   ```powershell",
                "   python backend/import_data.py",
                "   ```",
                "",
                "### Option B: Using MySQL Workbench or MySQL CLI",
                "1. Open MySQL Workbench (or terminal) on the other system.",
                "2. Import / execute `exports/cafe_1b_pos_backup.sql`:",
                "   ```powershell",
                '   mysql -u root -p < exports/cafe_1b_pos_backup.sql',
                "   ```",
            ]
        ),
        encoding="utf-8",
    )

    print(f"SQL export ({sql_method}): {sql_path} ({sql_path.stat().st_size} bytes)")
    print(f"JSON export: {json_path} ({json_path.stat().st_size} bytes)")
    print(
        f"Counts -> groups={len(snapshot['groups'])}, "
        f"branches={len(snapshot['offices'])}, "
        f"meals={len(snapshot['mealOptions'])}, "
        f"bills={len(snapshot['bills'])}, "
        f"transactions={len(snapshot['transactions'])}"
    )
    return exports_dir


if __name__ == "__main__":
    export_all()
