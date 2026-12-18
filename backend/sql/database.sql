-- Database: laundry_app
CREATE DATABASE IF NOT EXISTS `laundry_app` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `laundry_app`;

-- 1. Users (Owner/Admin & Pegawai)
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL,
  `username` VARCHAR(50) NOT NULL UNIQUE,
  `password` VARCHAR(255) NOT NULL,
  `role` ENUM('admin', 'pegawai') NOT NULL DEFAULT 'pegawai',
  `phone` VARCHAR(20) DEFAULT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Customers (Pelanggan)
CREATE TABLE IF NOT EXISTS `customers` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL,
  `phone` VARCHAR(20) NOT NULL,
  `address` TEXT DEFAULT NULL,
  `notes` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 3. Services (Layanan / Paket Laundry)
CREATE TABLE IF NOT EXISTS `services` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL,
  `category` ENUM('kiloan', 'satuan', 'dry_clean', 'express') NOT NULL DEFAULT 'kiloan',
  `unit` ENUM('kg', 'pcs', 'meter', 'pasang') NOT NULL DEFAULT 'kg',
  `price` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `duration_hours` INT NOT NULL DEFAULT 48,
  `description` TEXT DEFAULT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 4. Transactions (Transaksi Laundry)
CREATE TABLE IF NOT EXISTS `transactions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `invoice_number` VARCHAR(30) NOT NULL UNIQUE,
  `customer_id` INT NOT NULL,
  `user_id` INT NOT NULL,
  `status` ENUM('antrian', 'dicuci', 'disetrika', 'siap_diambil', 'selesai') NOT NULL DEFAULT 'antrian',
  `payment_status` ENUM('belum_bayar', 'dp', 'lunas') NOT NULL DEFAULT 'belum_bayar',
  `subtotal` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `discount` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `total_amount` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `paid_amount` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `notes` TEXT DEFAULT NULL,
  `estimated_done_at` DATETIME DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 5. Transaction Items (Detail Item Cucian)
CREATE TABLE IF NOT EXISTS `transaction_items` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `transaction_id` INT NOT NULL,
  `service_id` INT NOT NULL,
  `service_name` VARCHAR(100) NOT NULL,
  `unit` VARCHAR(20) NOT NULL,
  `quantity` DECIMAL(10,2) NOT NULL DEFAULT 1,
  `price` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `subtotal` DECIMAL(12,2) NOT NULL DEFAULT 0,
  FOREIGN KEY (`transaction_id`) REFERENCES `transactions`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 6. Payments (Riwayat Pembayaran / Pelunasan)
CREATE TABLE IF NOT EXISTS `payments` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `transaction_id` INT NOT NULL,
  `user_id` INT NOT NULL,
  `amount` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `payment_method` ENUM('tunai', 'qris', 'transfer', 'ewallet') NOT NULL DEFAULT 'tunai',
  `notes` VARCHAR(255) DEFAULT NULL,
  `paid_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`transaction_id`) REFERENCES `transactions`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 7. Expenses (Pengeluaran Operasional)
CREATE TABLE IF NOT EXISTS `expenses` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `title` VARCHAR(150) NOT NULL,
  `category` ENUM('detergen_parfum', 'listrik_air', 'gaji', 'peralatan', 'sewa', 'lainnya') NOT NULL DEFAULT 'lainnya',
  `amount` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `expense_date` DATE NOT NULL,
  `notes` TEXT DEFAULT NULL,
  `receipt_image` VARCHAR(255) DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 8. Settings (Pengaturan Toko & Struk)
CREATE TABLE IF NOT EXISTS `settings` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `shop_name` VARCHAR(100) NOT NULL DEFAULT 'CleanWash Laundry',
  `shop_address` TEXT DEFAULT NULL,
  `shop_phone` VARCHAR(30) DEFAULT NULL,
  `receipt_footer` VARCHAR(255) DEFAULT 'Terima kasih telah mencuci di tempat kami!',
  `printer_width` ENUM('58', '80') NOT NULL DEFAULT '58',
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- =============================================
-- SAMPLE DATA
-- =============================================

-- Default Users (password: admin123 & pegawai123)
INSERT INTO `users` (`name`, `username`, `password`, `role`, `phone`) VALUES
('Owner Laundry', 'admin', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin', '081234567890'),
('Kasir Siti', 'pegawai', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'pegawai', '081298765432');

-- Default Settings
INSERT INTO `settings` (`shop_name`, `shop_address`, `shop_phone`, `receipt_footer`, `printer_width`) VALUES
('CleanWash Laundry POS', 'Jl. Merdeka No. 45, Bandung', '0812-3456-7890', 'Terima kasih! Cucian bersih, wangi & rapi.', '58');

-- Sample Customers
INSERT INTO `customers` (`name`, `phone`, `address`, `notes`) VALUES
('Budi Santoso', '081311223344', 'Jl. Melati No. 12', 'Pisah baju putih'),
('Ani Wijaya', '081522334455', 'Perum Griya Asri Blok B4', 'Pakai parfum lavender'),
('Rudi Hartono', '081733445566', 'Jl. Kenanga No. 8', NULL),
('Dewi Lestari', '081944556677', 'Apartemen Mawar Lt. 5', 'Antar jemput'),
('Pelanggan Umum', '080000000000', '-', 'Walk-in customer');

-- Sample Services
INSERT INTO `services` (`name`, `category`, `unit`, `price`, `duration_hours`, `description`) VALUES
('Cuci Komplit Reguler', 'kiloan', 'kg', 7000, 48, 'Cuci + Kering + Setrika Rapi (2 Hari)'),
('Cuci Komplit Express', 'express', 'kg', 12000, 12, 'Cuci + Kering + Setrika Kilat (12 Jam)'),
('Cuci Kering Lipat', 'kiloan', 'kg', 5000, 24, 'Cuci + Kering + Lipat tanpa setrika'),
('Setrika Saja', 'kiloan', 'kg', 5000, 24, 'Setrika uap rapi + parfum'),
('Cuci Bedcover Besar', 'satuan', 'pcs', 35000, 72, 'Bedcover ukuran King/Queen'),
('Cuci Jas / Blazer', 'dry_clean', 'pcs', 25000, 48, 'Dry clean khusus jas & blazer'),
('Cuci Sepatu Sneakers', 'satuan', 'pasang', 30000, 72, 'Deep clean sepatu'),
('Cuci Karpet', 'satuan', 'meter', 15000, 96, 'Cuci karpet per meter persegi');

-- Sample Transactions
INSERT INTO `transactions` (`invoice_number`, `customer_id`, `user_id`, `status`, `payment_status`, `subtotal`, `discount`, `total_amount`, `paid_amount`, `notes`, `estimated_done_at`) VALUES
('INV-20261218-001', 1, 2, 'siap_diambil', 'lunas', 35000, 0, 35000, 35000, 'Parfum Ocean Fresh', DATE_ADD(NOW(), INTERVAL 1 DAY)),
('INV-20261218-002', 2, 2, 'dicuci', 'dp', 60000, 5000, 55000, 30000, 'DP dulu', DATE_ADD(NOW(), INTERVAL 2 DAY)),
('INV-20261218-003', 3, 1, 'antrian', 'belum_bayar', 35000, 0, 35000, 0, NULL, DATE_ADD(NOW(), INTERVAL 3 DAY));

INSERT INTO `transaction_items` (`transaction_id`, `service_id`, `service_name`, `unit`, `quantity`, `price`, `subtotal`) VALUES
(1, 1, 'Cuci Komplit Reguler', 'kg', 5.0, 7000, 35000),
(2, 2, 'Cuci Komplit Express', 'kg', 5.0, 12000, 60000),
(3, 5, 'Cuci Bedcover Besar', 'pcs', 1.0, 35000, 35000);

INSERT INTO `payments` (`transaction_id`, `user_id`, `amount`, `payment_method`, `notes`) VALUES
(1, 2, 35000, 'tunai', 'Pembayaran lunas di kasir'),
(2, 2, 30000, 'qris', 'DP awal via QRIS');

INSERT INTO `expenses` (`user_id`, `title`, `category`, `amount`, `expense_date`, `notes`) VALUES
(1, 'Beli Detergen Cair 20L', 'detergen_parfum', 185000, CURDATE(), 'Stok bulanan'),
(1, 'Token Listrik Mesin Cuci', 'listrik_air', 250000, CURDATE(), 'Listrik 3500W'),
(2, 'Plastik Packing & Hanger', 'peralatan', 75000, CURDATE(), 'Kebutuhan packing');
