-- MySQL dump 10.13  Distrib 8.0.46, for Win64 (x86_64)
--
-- Host: 127.0.0.1    Database: cafe_1b_pos
-- ------------------------------------------------------
-- Server version	8.0.46

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Current Database: `cafe_1b_pos`
--

CREATE DATABASE /*!32312 IF NOT EXISTS*/ `cafe_1b_pos` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;

USE `cafe_1b_pos`;

--
-- Table structure for table `bill_items`
--

DROP TABLE IF EXISTS `bill_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `bill_items` (
  `id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `bill_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `meal_option_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `label` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `quantity` int NOT NULL DEFAULT '0',
  `unit_price` decimal(10,2) NOT NULL DEFAULT '0.00',
  `delivery_date` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `notes` text COLLATE utf8mb4_unicode_ci,
  `sort_order` int NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  KEY `idx_bill_items_bill_id` (`bill_id`),
  CONSTRAINT `fk_bill_items_bill` FOREIGN KEY (`bill_id`) REFERENCES `bills` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `bill_items`
--

LOCK TABLES `bill_items` WRITE;
/*!40000 ALTER TABLE `bill_items` DISABLE KEYS */;
INSERT INTO `bill_items` VALUES ('bill-5d28a07b-0-b4d989','bill-5d28a07b','regular-meal','Regular Meal',12,85.00,'2026-12-14','',0),('bill-5d28a07b-1-f3190b','bill-5d28a07b','special-meal','Special Meal',1,140.00,'2026-12-15','',1),('bill-5d28a07b-2-548285','bill-5d28a07b','regular-meal','Regular Meal',23,85.00,'2026-12-16','',2),('bill-5d28a07b-3-7aaf99','bill-5d28a07b','regular-meal','Regular Meal',5,85.00,'2026-12-17','',3),('li-2026-12-08-regular-meal','bill-lfs-corp-1','regular-meal','Regular Meal',13,85.00,'2026-12-08','',0),('li-2026-12-09-regular-meal','bill-lfs-corp-1','regular-meal','Regular Meal',10,85.00,'2026-12-09','',1),('li-2026-12-10-regular-meal','bill-lfs-corp-1','regular-meal','Regular Meal',9,85.00,'2026-12-10','',2),('li-2026-12-11-regular-meal','bill-lfs-corp-1','regular-meal','Regular Meal',10,85.00,'2026-12-11','',3),('li-2026-12-12-regular-meal','bill-lfs-corp-1','regular-meal','Regular Meal',12,85.00,'2026-12-12','',4),('li-2026-12-12-snacks','bill-lfs-corp-1','snacks','Snacks',2,50.00,'2026-12-12','',6),('li-2026-12-12-special-meal','bill-lfs-corp-1','special-meal','Special Meal',6,140.00,'2026-12-12','',5),('li-2026-12-14-regular-meal','bill-ea2aa3ae','regular-meal','Regular Meal',7,120.00,'2026-12-14','',0),('li-2026-12-15-regular-meal','bill-ea2aa3ae','regular-meal','Regular Meal',14,120.00,'2026-12-15','',1),('li-tied-1','bill-tied-behala-1','regular-meal','Regular Meal',16,100.00,'2026-12-14','',0),('li-tied-2','bill-tied-behala-1','snacks','Snacks',14,50.00,'2026-12-14','',1),('li-tied-3','bill-tied-behala-1','regular-meal','Regular Meal',18,100.00,'2026-12-15','',2),('li-tied-4','bill-tied-behala-1','regular-meal','Regular Meal',20,100.00,'2026-12-16','',3),('li-tied-5','bill-tied-behala-1','special-meal','Special Meal',4,140.00,'2026-12-16','',4),('li-tied-6','bill-tied-behala-1','regular-meal','Regular Meal',17,100.00,'2026-12-17','',5),('li-tied-7','bill-tied-behala-1','regular-meal','Regular Meal',22,100.00,'2026-12-18','',6),('li-tied-8','bill-tied-behala-1','snacks','Snacks',15,50.00,'2026-12-18','',7);
/*!40000 ALTER TABLE `bill_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `bills`
--

DROP TABLE IF EXISTS `bills`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `bills` (
  `id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `office_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `group_name_snapshot` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `company_name_snapshot` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `office_name_snapshot` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `office_prefix` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `bill_month` int NOT NULL,
  `bill_year` int NOT NULL,
  `sequence_count` int NOT NULL,
  `invoice_number` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `issue_date` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `due_date` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `period_start` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `period_end` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `delivery_charge` decimal(10,2) NOT NULL DEFAULT '0.00',
  `discount_amount` decimal(10,2) NOT NULL DEFAULT '0.00',
  `tax_percent` decimal(5,2) NOT NULL DEFAULT '0.00',
  `manual_total_override` decimal(12,2) DEFAULT NULL,
  `amount_paid` decimal(12,2) NOT NULL DEFAULT '0.00',
  `status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'sent',
  `notes` text COLLATE utf8mb4_unicode_ci,
  `created_at` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `updated_at` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_bills_office_id` (`office_id`),
  KEY `idx_bills_invoice_number` (`invoice_number`),
  KEY `idx_bills_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `bills`
--

LOCK TABLES `bills` WRITE;
/*!40000 ALTER TABLE `bills` DISABLE KEYS */;
INSERT INTO `bills` VALUES ('bill-5d28a07b','office-lfs-bansdroni','Kotak LFS Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','BANSDRONI','KOT',12,2026,4,'KOT-12-26-04','2026-12-20','2026-12-30','2026-12-14','2026-12-17',0.00,0.00,0.00,NULL,566.00,'partial','','2026-12-20T12:42:14.456Z','2026-12-20T12:42:52.338Z'),('bill-ea2aa3ae','office-lfs-bansdroni','Kotak LFS Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','BANSDRONI','KOT',12,2026,3,'KOT-12-26-03','2026-12-20','2026-12-30','2026-12-14','2026-12-15',0.00,0.00,0.00,NULL,0.00,'sent','','2026-12-20T12:25:35.073Z','2026-12-20T12:30:00Z'),('bill-lfs-corp-1','office-lfs-corporate-house','Kotak LFS Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','CORPORATE HOUSE','KOT',12,2026,1,'KOT-12-26-01','2026-12-14','2026-12-24','2026-12-08','2026-12-12',0.00,0.00,0.00,NULL,1457.00,'partial','Kotak LFS Group — Corporate House weekly lunch box deliveries (08/12 to 11/12).','2026-12-14T17:30:00.000Z','2026-12-20T12:36:06.496Z'),('bill-tied-behala-1','office-tied-behala','Kotak Tied Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','BEHALA','KOT',12,2026,2,'KOT-12-26-02','2026-12-19','2026-12-29','2026-12-14','2026-12-18',0.00,0.00,0.00,NULL,11310.00,'paid','Kotak Tied Group — Behala branch weekly multi-date deliveries (14/12 to 18/12).','2026-12-19T18:00:00.000Z','2026-12-20T12:14:41.780240Z');
/*!40000 ALTER TABLE `bills` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `business_settings`
--

DROP TABLE IF EXISTS `business_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `business_settings` (
  `id` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `business_name` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `tagline` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `phone` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `email` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `address` text COLLATE utf8mb4_unicode_ci,
  `pan` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `gstin` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `upi_id` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `bank_details` text COLLATE utf8mb4_unicode_ci,
  `currency_symbol` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '₹',
  `default_payment_terms_days` int NOT NULL DEFAULT '10',
  `invoice_footer_note` text COLLATE utf8mb4_unicode_ci,
  `show_stamp_on_bills` tinyint(1) NOT NULL DEFAULT '1',
  `custom_stamp_data_url` mediumtext COLLATE utf8mb4_unicode_ci,
  `show_signature_on_bills` tinyint(1) NOT NULL DEFAULT '1',
  `custom_signature_data_url` mediumtext COLLATE utf8mb4_unicode_ci,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `business_settings`
--

LOCK TABLES `business_settings` WRITE;
/*!40000 ALTER TABLE `business_settings` DISABLE KEYS */;
INSERT INTO `business_settings` VALUES ('main','CAFÉ 1B','Bulk Corporate Tiffin & Courier Delivery','(M) 7003070146 / (W) 8013116936','billing@cafe1b.in','1B Balu Hakkak Lane, Park Circus, Kolkata - 700017','AKPPG9391P','NOT APPLICABLE','7003070146@upi','Bank / UPI details available on request','₹',10,'Please clear pending corporate tiffin dues by the due date. Share payment screenshot on WhatsApp for quick reconciliation.',1,NULL,1,NULL);
/*!40000 ALTER TABLE `business_settings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `meal_options`
--

DROP TABLE IF EXISTS `meal_options`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `meal_options` (
  `id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `default_price` decimal(10,2) NOT NULL DEFAULT '0.00',
  `category` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'meal',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `sort_order` int NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `meal_options`
--

LOCK TABLES `meal_options` WRITE;
/*!40000 ALTER TABLE `meal_options` DISABLE KEYS */;
INSERT INTO `meal_options` VALUES ('regular-meal','Regular Meal','Standard corporate lunch box (Dal, 1 Sabzi, 4 Rotis, Rice, Salad)',85.00,'meal',1,1),('snacks','Snacks','Evening office box (Samosa / Sandwich / Cutlet + Tea/Coffee pouch)',50.00,'snacks',1,3),('special-meal','Special Meal','Deluxe tiffin (Paneer/Special Sabzi, Dal Makhani, Pulao, 4 Butter Rotis, Sweet)',140.00,'meal',1,2);
/*!40000 ALTER TABLE `meal_options` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `office_groups`
--

DROP TABLE IF EXISTS `office_groups`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `office_groups` (
  `id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `company_name` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `prefix` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `default_food_price` decimal(10,2) NOT NULL DEFAULT '85.00',
  `description` text COLLATE utf8mb4_unicode_ci,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `updated_at` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `office_groups`
--

LOCK TABLES `office_groups` WRITE;
/*!40000 ALTER TABLE `office_groups` DISABLE KEYS */;
INSERT INTO `office_groups` VALUES ('grp-kotak-lfs','Kotak LFS Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','KOT',85.00,'Kotak LFS Group corporate branches (₹85.00 per lunch box)',1,'2026-12-01T08:00:00.000Z','2026-12-01T08:00:00.000Z'),('grp-kotak-tied','Kotak Tied Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','KOT',100.00,'Kotak Tied Group corporate branches (₹100.00 per lunch box)',1,'2026-12-01T08:00:00.000Z','2026-12-01T08:00:00.000Z');
/*!40000 ALTER TABLE `office_groups` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `offices`
--

DROP TABLE IF EXISTS `offices`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `offices` (
  `id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `group_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `group_name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `company_name` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `name` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `prefix` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `food_price` decimal(10,2) NOT NULL DEFAULT '85.00',
  `contact_person` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `phone` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `email` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `address` text COLLATE utf8mb4_unicode_ci,
  `pan` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `gstin` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `default_tiffin_estimate` int NOT NULL DEFAULT '14',
  `notes` text COLLATE utf8mb4_unicode_ci,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `updated_at` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_offices_group_id` (`group_id`),
  KEY `idx_offices_prefix` (`prefix`),
  CONSTRAINT `fk_offices_group` FOREIGN KEY (`group_id`) REFERENCES `office_groups` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `offices`
--

LOCK TABLES `offices` WRITE;
/*!40000 ALTER TABLE `offices` DISABLE KEYS */;
INSERT INTO `offices` VALUES ('office-lfs-bansdroni','grp-kotak-lfs','Kotak LFS Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','BANSDRONI','KOT',85.00,'','','','MILLENIUM TOWER, 237 N S C BOSE ROAD, KOLKATA - 700047, 1ST FLOOR','','',14,'Kotak LFS Group • Branch #1',1,'2026-12-01T08:10:00.000Z','2026-12-01T08:10:00.000Z'),('office-lfs-corporate-house','grp-kotak-lfs','Kotak LFS Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','CORPORATE HOUSE','KOT',85.00,'','','','CORPORATE HOUSE, 3A SHAKESPEARE SARANI, KOLKATA - 700071, 4TH FLOOR','','',14,'Kotak LFS Group • Branch #2',1,'2026-12-01T08:11:00.000Z','2026-12-01T08:11:00.000Z'),('office-lfs-dalhousie','grp-kotak-lfs','Kotak LFS Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','DALHOUSIE BRANCH','KOT',85.00,'','','','69, GANESH CHANDRA AVENUE, KOLKATA - 700013, 2ND FLOOR','','',14,'Kotak LFS Group • Branch #3',1,'2026-12-01T08:12:00.000Z','2026-12-01T08:12:00.000Z'),('office-lfs-gariahat','grp-kotak-lfs','Kotak LFS Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','GARIAHAT BRANCH','KOT',85.00,'','','','BANIK TOWER, 26 HINDUSTHAN PARK, KOLKATA - 700029, 6TH FLOOR','','',14,'Kotak LFS Group • Branch #4',1,'2026-12-01T08:13:00.000Z','2026-12-01T08:13:00.000Z'),('office-lfs-kankurgachi','grp-kotak-lfs','Kotak LFS Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','KANKURGACHI','KOT',85.00,'','','','P44, CIT ROAD SCHEME 7M, KOLKATA - 700054','','',14,'Kotak LFS Group • Branch #5',1,'2026-12-01T08:14:00.000Z','2026-12-01T08:14:00.000Z'),('office-lfs-rashbehari','grp-kotak-lfs','Kotak LFS Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','RASHBEHARI','KOT',85.00,'','','','MERLIN LINK, 166B S P MUKHERJEE ROAD, KOLKATA - 700026, 2ND FLOOR','','',14,'Kotak LFS Group • Branch #6',1,'2026-12-01T08:15:00.000Z','2026-12-01T08:15:00.000Z'),('office-lfs-taratala','grp-kotak-lfs','Kotak LFS Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','TARATALA','KOT',85.00,'','','','62, BANKIM MUKHERJEE SARANI, NEW ALIPORE, KOLKATA - 700053, 1ST FLOOR','','',14,'Kotak LFS Group • Branch #7',1,'2026-12-01T08:16:00.000Z','2026-12-01T08:16:00.000Z'),('office-tied-behala','grp-kotak-tied','Kotak Tied Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','BEHALA','KOT',100.00,'','','','THE WILLOW TOWER, 115A RAJA RAM MOHAN ROY ROAD, KOLKATA - 700008, 1ST FLOOR','','',14,'Kotak Tied Group • Branch #1',1,'2026-12-01T08:20:00.000Z','2026-12-01T08:20:00.000Z'),('office-tied-bhawanipore','grp-kotak-tied','Kotak Tied Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','BHAWANIPORE','KOT',100.00,'','','','9, SHYAMA PRASAD MUKHERJEE ROAD, ZENITH BUILDING, KOLKATA - 700025, 1ST FLOOR','','',14,'Kotak Tied Group • Branch #2',1,'2026-12-01T08:21:00.000Z','2026-12-01T08:21:00.000Z'),('office-tied-gariahat','grp-kotak-tied','Kotak Tied Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','GARIAHAT','KOT',100.00,'','','','145 RASHBEHARI AVENUE, SPENCERS MALL, KOLKATA - 700029, 2ND FLOOR','','',14,'Kotak Tied Group • Branch #3',1,'2026-12-01T08:22:00.000Z','2026-12-01T08:22:00.000Z'),('office-tied-jadavpur','grp-kotak-tied','Kotak Tied Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','JADAVPUR','KOT',100.00,'','','','6 RAJA S C MULLICK ROAD, JADAVPUR, KOLKATA - 700032, 1ST FLOOR','','',14,'Kotak Tied Group • Branch #4',1,'2026-12-01T08:23:00.000Z','2026-12-01T08:23:00.000Z'),('office-tied-kanak','grp-kotak-tied','Kotak Tied Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','KANAK','KOT',100.00,'','','','41, CHOWRINGEE ROAD, KANAK BUILDING, KOLKATA - 700071, 1ST FLOOR','','',14,'Kotak Tied Group • Branch #5',1,'2026-12-01T08:24:00.000Z','2026-12-01T08:24:00.000Z'),('office-tied-kankurgachi','grp-kotak-tied','Kotak Tied Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','KANKURGACHI','KOT',100.00,'','','','190B, MANICKTALA MAIN ROAD, KANKURGACHI, KOLKATA - 700054, 1ST FLOOR','','',14,'Kotak Tied Group • Branch #6',1,'2026-12-01T08:25:00.000Z','2026-12-01T08:25:00.000Z'),('office-tied-minto-park','grp-kotak-tied','Kotak Tied Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','MINTO PARK','KOT',100.00,'','','','11/1, SARAT BOSE ROAD, IDEAL PLAZA, KOLKATA - 700020, 2ND FLOOR','','',14,'Kotak Tied Group • Branch #7',1,'2026-12-01T08:26:00.000Z','2026-12-01T08:26:00.000Z'),('office-tied-nager-bazar','grp-kotak-tied','Kotak Tied Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','NAGER BAZAR','KOT',100.00,'','','','180, DUM DUM ROAD, NAGER BAZAR, KOLKATA - 700074, 1ST FLOOR','','',14,'Kotak Tied Group • Branch #8',1,'2026-12-01T08:27:00.000Z','2026-12-01T08:27:00.000Z'),('office-tied-rn-mukherjee','grp-kotak-tied','Kotak Tied Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','R N MUKHERJEE','KOT',100.00,'','','','3/1, R N MUKHERJEE ROAD, SHREERAM CHAMBER, KOLKATA - 700001, 2ND FLOOR','','',14,'Kotak Tied Group • Branch #9',1,'2026-12-01T08:28:00.000Z','2026-12-01T08:28:00.000Z'),('office-tied-shyambazar','grp-kotak-tied','Kotak Tied Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','SHYAMBAZAR','KOT',100.00,'','','','25 BHUPENDRA BOSE AVENUE, SEACOM SARVOTTAM, KOLKATA - 700004, 4TH FLOOR','','',14,'Kotak Tied Group • Branch #10',1,'2026-12-01T08:29:00.000Z','2026-12-01T08:29:00.000Z'),('office-tied-sunny-tower','grp-kotak-tied','Kotak Tied Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','SUNNY TOWER','KOT',100.00,'','','','43 ASHUTOSH CHOWDHURY AVENUE, SUNNY TOWER, KOLKATA - 700019, 1ST FLOOR','','',14,'Kotak Tied Group • Branch #11',1,'2026-12-01T08:30:00.000Z','2026-12-01T08:30:00.000Z'),('office-tied-tollygaunge','grp-kotak-tied','Kotak Tied Group','KOTAK MAHINDRA LIFE INSURANCE CO. LTD','TOLLYGAUNGE','KOT',100.00,'','','','233/1, N S C BOSE ROAD, SHANTINIKETAN BUILDING, KOLKATA - 700047, 1ST FLOOR','','',14,'Kotak Tied Group • Branch #12',1,'2026-12-01T08:31:00.000Z','2026-12-01T08:31:00.000Z');
/*!40000 ALTER TABLE `offices` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payment_transactions`
--

DROP TABLE IF EXISTS `payment_transactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payment_transactions` (
  `id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `bill_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `office_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `invoice_number` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `group_name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `office_name` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `amount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `payment_date` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `payment_mode` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'UPI',
  `reference_no` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `payment_type` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'part',
  `notes` text COLLATE utf8mb4_unicode_ci,
  `created_at` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_tx_bill_id` (`bill_id`),
  KEY `idx_tx_payment_date` (`payment_date`),
  CONSTRAINT `fk_tx_bill` FOREIGN KEY (`bill_id`) REFERENCES `bills` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payment_transactions`
--

LOCK TABLES `payment_transactions` WRITE;
/*!40000 ALTER TABLE `payment_transactions` DISABLE KEYS */;
INSERT INTO `payment_transactions` VALUES ('tx-6776fd4c','bill-lfs-corp-1','office-lfs-corporate-house','KOT-12-26-01','Kotak LFS Group','CORPORATE HOUSE',900.00,'2026-12-20','Bank Transfer','','part','','2026-12-20T12:36:06.496Z'),('tx-f6c771cd','bill-5d28a07b','office-lfs-bansdroni','KOT-12-26-04','Kotak LFS Group','BANSDRONI',566.00,'2026-12-20','UPI','','part','','2026-12-20T12:42:52.338Z');
/*!40000 ALTER TABLE `payment_transactions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping routines for database 'cafe_1b_pos'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-24 17:52:41
