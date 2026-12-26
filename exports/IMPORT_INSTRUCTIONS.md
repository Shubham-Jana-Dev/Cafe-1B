# Cafe 1B POS — Data Export & Migration Guide

Exported on: `2026-12-26 11:36:55`

## Contents
- `cafe_1b_pos_backup.sql`: Full MySQL database dump (schema + all data).
- `cafe_1b_pos_backup.json`: Full JSON backup of groups, branches, meal options, bills, transactions, and settings.
- `csv/`: Individual CSV spreadsheets for Excel or BI tools.

## How to Restore on Your Other System

### Option A: Using Python Import Script (Recommended)
1. Copy the project and `exports/cafe_1b_pos_backup.json` to your other system.
2. Configure `backend/.env` with that machine's MySQL credentials.
3. Run:
   ```powershell
   python backend/import_data.py
   ```

### Option B: Using MySQL Workbench or MySQL CLI
1. Open MySQL Workbench (or terminal) on the other system.
2. Import / execute `exports/cafe_1b_pos_backup.sql`:
   ```powershell
   mysql -u root -p < exports/cafe_1b_pos_backup.sql
   ```