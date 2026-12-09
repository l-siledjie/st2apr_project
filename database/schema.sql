-- phpMyAdmin SQL Dump
-- version 5.2.0
-- https://www.phpmyadmin.net/
--
-- Hôte : 127.0.0.1:3307
-- Généré le : mer. 09 déc. 2026 à 09:46
-- Version du serveur : 10.4.27-MariaDB
-- Version de PHP : 8.0.25

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de données : `solvana_pharma`
--

-- --------------------------------------------------------

--
-- Structure de la table `alerts`
--

CREATE TABLE `alerts` (
  `id` bigint(20) NOT NULL,
  `stock_id` bigint(20) DEFAULT NULL,
  `recall_id` bigint(20) DEFAULT NULL,
  `shipment_id` bigint(20) DEFAULT NULL,
  `temperature_reading_id` bigint(20) DEFAULT NULL,
  `type` enum('LOW_STOCK','TEMPERATURE','NEAR_EXPIRY','DELAY','RECALL') NOT NULL,
  `message` text NOT NULL,
  `status` enum('OPEN','ACKNOWLEDGED','CLOSED') NOT NULL DEFAULT 'OPEN',
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `alert_recipients`
--

CREATE TABLE `alert_recipients` (
  `alert_id` bigint(20) NOT NULL,
  `user_id` bigint(20) NOT NULL,
  `acknowledged_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `audit_logs`
--

CREATE TABLE `audit_logs` (
  `id` bigint(20) NOT NULL,
  `user_id` bigint(20) NOT NULL,
  `action` varchar(100) NOT NULL,
  `details` text DEFAULT NULL,
  `recorded_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `batches`
--

CREATE TABLE `batches` (
  `id` bigint(20) NOT NULL,
  `batch_number` varchar(80) NOT NULL,
  `product_id` bigint(20) NOT NULL,
  `supplier_id` bigint(20) NOT NULL,
  `expiry_date` date NOT NULL,
  `status` enum('RELEASED','QUARANTINED','RECALLED','EXPIRED') NOT NULL DEFAULT 'RELEASED'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `orders`
--

CREATE TABLE `orders` (
  `id` bigint(20) NOT NULL,
  `order_number` varchar(80) NOT NULL,
  `site_id` bigint(20) NOT NULL,
  `supplier_id` bigint(20) NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `required_delivery_at` datetime DEFAULT NULL,
  `status` enum('CREATED','VALIDATED','SHIPPED','DELIVERED','CANCELLED') NOT NULL DEFAULT 'CREATED'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `order_items`
--

CREATE TABLE `order_items` (
  `id` bigint(20) NOT NULL,
  `order_id` bigint(20) NOT NULL,
  `product_id` bigint(20) NOT NULL,
  `quantity` int(11) NOT NULL CHECK (`quantity` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `products`
--

CREATE TABLE `products` (
  `id` bigint(20) NOT NULL,
  `name` varchar(150) NOT NULL,
  `official_code` varchar(80) NOT NULL,
  `temperature_sensitive` tinyint(1) NOT NULL DEFAULT 0,
  `min_temperature` decimal(6,2) DEFAULT NULL,
  `max_temperature` decimal(6,2) DEFAULT NULL
) ;

-- --------------------------------------------------------

--
-- Structure de la table `quality_issues`
--

CREATE TABLE `quality_issues` (
  `id` bigint(20) NOT NULL,
  `batch_id` bigint(20) NOT NULL,
  `description` text NOT NULL,
  `detected_at` datetime NOT NULL DEFAULT current_timestamp(),
  `status` enum('OPEN','INVESTIGATING','RESOLVED') NOT NULL DEFAULT 'OPEN',
  `resolution` text DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `recalls`
--

CREATE TABLE `recalls` (
  `id` bigint(20) NOT NULL,
  `batch_id` bigint(20) NOT NULL,
  `quality_issue_id` bigint(20) DEFAULT NULL,
  `triggered_by` bigint(20) NOT NULL,
  `recall_date` datetime NOT NULL DEFAULT current_timestamp(),
  `reason` text NOT NULL,
  `status` enum('OPEN','CLOSED') NOT NULL DEFAULT 'OPEN'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `recommendations`
--

CREATE TABLE `recommendations` (
  `id` bigint(20) NOT NULL,
  `shipment_id` bigint(20) NOT NULL,
  `transport_mode_id` bigint(20) NOT NULL,
  `reviewed_by` bigint(20) DEFAULT NULL,
  `estimated_cost` decimal(12,2) NOT NULL CHECK (`estimated_cost` >= 0),
  `estimated_delay` int(11) NOT NULL CHECK (`estimated_delay` >= 0),
  `cold_chain_ok` tinyint(1) NOT NULL,
  `stock_available` tinyint(1) NOT NULL,
  `initially_recommended` tinyint(1) NOT NULL DEFAULT 0,
  `status` enum('PROPOSED','ACCEPTED','ADJUSTED','REJECTED') NOT NULL DEFAULT 'PROPOSED',
  `adjustment_reason` text DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `sales`
--

CREATE TABLE `sales` (
  `id` bigint(20) NOT NULL,
  `sale_number` varchar(80) NOT NULL,
  `site_id` bigint(20) NOT NULL,
  `channel` enum('PHARMACY','ONLINE') NOT NULL,
  `status` enum('PENDING','RESERVED','COMPLETED','CANCELLED') NOT NULL DEFAULT 'PENDING',
  `sale_date` datetime NOT NULL DEFAULT current_timestamp(),
  `reservation_expires_at` datetime DEFAULT NULL,
  `customer_reference` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `sale_items`
--

CREATE TABLE `sale_items` (
  `id` bigint(20) NOT NULL,
  `sale_id` bigint(20) NOT NULL,
  `stock_id` bigint(20) NOT NULL,
  `quantity` int(11) NOT NULL CHECK (`quantity` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `shipments`
--

CREATE TABLE `shipments` (
  `id` bigint(20) NOT NULL,
  `shipment_number` varchar(80) NOT NULL,
  `order_id` bigint(20) NOT NULL,
  `origin_site_id` bigint(20) DEFAULT NULL,
  `destination_site_id` bigint(20) NOT NULL,
  `supplier_id` bigint(20) DEFAULT NULL,
  `carrier_user_id` bigint(20) DEFAULT NULL,
  `transport_mode_id` bigint(20) DEFAULT NULL,
  `departure_date` datetime DEFAULT NULL,
  `estimated_arrival` datetime DEFAULT NULL,
  `actual_arrival` datetime DEFAULT NULL,
  `status` enum('PLANNED','IN_TRANSIT','DELIVERED','INCIDENT') NOT NULL DEFAULT 'PLANNED',
  `cost` decimal(12,2) DEFAULT NULL CHECK (`cost` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `shipment_items`
--

CREATE TABLE `shipment_items` (
  `id` bigint(20) NOT NULL,
  `shipment_id` bigint(20) NOT NULL,
  `batch_id` bigint(20) NOT NULL,
  `quantity` int(11) NOT NULL CHECK (`quantity` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `sites`
--

CREATE TABLE `sites` (
  `id` bigint(20) NOT NULL,
  `name` varchar(150) NOT NULL,
  `address` varchar(255) NOT NULL,
  `post_code` varchar(20) DEFAULT NULL,
  `country` varchar(80) NOT NULL,
  `region` varchar(100) NOT NULL,
  `type` enum('PHARMACY','HOSPITAL','DISTRIBUTION_CENTER') NOT NULL,
  `capacity` int(11) DEFAULT NULL CHECK (`capacity` >= 0),
  `cold_storage` tinyint(1) NOT NULL DEFAULT 0,
  `active` tinyint(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `stocks`
--

CREATE TABLE `stocks` (
  `id` bigint(20) NOT NULL,
  `site_id` bigint(20) NOT NULL,
  `batch_id` bigint(20) NOT NULL,
  `quantity` int(11) NOT NULL DEFAULT 0,
  `reserved_quantity` int(11) NOT NULL DEFAULT 0,
  `threshold` int(11) NOT NULL DEFAULT 0,
  `last_update` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ;

-- --------------------------------------------------------

--
-- Structure de la table `stock_movements`
--

CREATE TABLE `stock_movements` (
  `id` bigint(20) NOT NULL,
  `stock_id` bigint(20) NOT NULL,
  `sale_item_id` bigint(20) DEFAULT NULL,
  `shipment_item_id` bigint(20) DEFAULT NULL,
  `quantity` int(11) NOT NULL CHECK (`quantity` <> 0),
  `type` enum('INBOUND','OUTBOUND','SALE','RETURN','ADJUSTMENT') NOT NULL,
  `reference` varchar(150) DEFAULT NULL,
  `recorded_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `suppliers`
--

CREATE TABLE `suppliers` (
  `id` bigint(20) NOT NULL,
  `name` varchar(150) NOT NULL,
  `official_code` varchar(80) NOT NULL,
  `country` varchar(80) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `temperature_readings`
--

CREATE TABLE `temperature_readings` (
  `id` bigint(20) NOT NULL,
  `site_id` bigint(20) DEFAULT NULL,
  `shipment_id` bigint(20) DEFAULT NULL,
  `sensor_reference` varchar(100) DEFAULT NULL,
  `storage_zone` varchar(100) DEFAULT NULL,
  `temperature` decimal(6,2) NOT NULL,
  `recorded_at` datetime NOT NULL DEFAULT current_timestamp()
) ;

-- --------------------------------------------------------

--
-- Structure de la table `transport_modes`
--

CREATE TABLE `transport_modes` (
  `id` bigint(20) NOT NULL,
  `type` enum('REFRIGERATED_TRUCK','AIR_FREIGHT','STANDARD_TRUCK','COURIER') NOT NULL,
  `cold_chain` tinyint(1) NOT NULL DEFAULT 0,
  `base_cost` decimal(12,2) NOT NULL CHECK (`base_cost` >= 0),
  `estimated_speed` decimal(8,2) DEFAULT NULL CHECK (`estimated_speed` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `users`
--

CREATE TABLE `users` (
  `id` bigint(20) NOT NULL,
  `first_name` varchar(100) NOT NULL,
  `last_name` varchar(100) NOT NULL,
  `email` varchar(190) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role` enum('ADMIN','REGIONAL_PLANNER','PHARMACIST','QUALITY','SUPPLIER','PARTNER') NOT NULL,
  `status` enum('PENDING','ACTIVE','INACTIVE') NOT NULL DEFAULT 'PENDING',
  `region` varchar(100) DEFAULT NULL,
  `site_id` bigint(20) DEFAULT NULL,
  `supplier_id` bigint(20) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Index pour les tables déchargées
--

--
-- Index pour la table `alerts`
--
ALTER TABLE `alerts`
  ADD PRIMARY KEY (`id`),
  ADD KEY `stock_id` (`stock_id`),
  ADD KEY `recall_id` (`recall_id`),
  ADD KEY `shipment_id` (`shipment_id`),
  ADD KEY `temperature_reading_id` (`temperature_reading_id`);

--
-- Index pour la table `alert_recipients`
--
ALTER TABLE `alert_recipients`
  ADD PRIMARY KEY (`alert_id`,`user_id`),
  ADD KEY `user_id` (`user_id`);

--
-- Index pour la table `audit_logs`
--
ALTER TABLE `audit_logs`
  ADD PRIMARY KEY (`id`),
  ADD KEY `user_id` (`user_id`);

--
-- Index pour la table `batches`
--
ALTER TABLE `batches`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `product_id` (`product_id`,`batch_number`),
  ADD KEY `supplier_id` (`supplier_id`);

--
-- Index pour la table `orders`
--
ALTER TABLE `orders`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `order_number` (`order_number`),
  ADD KEY `site_id` (`site_id`),
  ADD KEY `supplier_id` (`supplier_id`);

--
-- Index pour la table `order_items`
--
ALTER TABLE `order_items`
  ADD PRIMARY KEY (`id`),
  ADD KEY `order_id` (`order_id`),
  ADD KEY `product_id` (`product_id`);

--
-- Index pour la table `products`
--
ALTER TABLE `products`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `official_code` (`official_code`);

--
-- Index pour la table `quality_issues`
--
ALTER TABLE `quality_issues`
  ADD PRIMARY KEY (`id`),
  ADD KEY `batch_id` (`batch_id`);

--
-- Index pour la table `recalls`
--
ALTER TABLE `recalls`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `quality_issue_id` (`quality_issue_id`),
  ADD KEY `batch_id` (`batch_id`),
  ADD KEY `triggered_by` (`triggered_by`);

--
-- Index pour la table `recommendations`
--
ALTER TABLE `recommendations`
  ADD PRIMARY KEY (`id`),
  ADD KEY `shipment_id` (`shipment_id`),
  ADD KEY `transport_mode_id` (`transport_mode_id`),
  ADD KEY `reviewed_by` (`reviewed_by`);

--
-- Index pour la table `sales`
--
ALTER TABLE `sales`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `sale_number` (`sale_number`),
  ADD KEY `site_id` (`site_id`);

--
-- Index pour la table `sale_items`
--
ALTER TABLE `sale_items`
  ADD PRIMARY KEY (`id`),
  ADD KEY `sale_id` (`sale_id`),
  ADD KEY `stock_id` (`stock_id`);

--
-- Index pour la table `shipments`
--
ALTER TABLE `shipments`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `shipment_number` (`shipment_number`),
  ADD KEY `order_id` (`order_id`),
  ADD KEY `origin_site_id` (`origin_site_id`),
  ADD KEY `destination_site_id` (`destination_site_id`),
  ADD KEY `supplier_id` (`supplier_id`),
  ADD KEY `carrier_user_id` (`carrier_user_id`),
  ADD KEY `transport_mode_id` (`transport_mode_id`);

--
-- Index pour la table `shipment_items`
--
ALTER TABLE `shipment_items`
  ADD PRIMARY KEY (`id`),
  ADD KEY `shipment_id` (`shipment_id`),
  ADD KEY `batch_id` (`batch_id`);

--
-- Index pour la table `sites`
--
ALTER TABLE `sites`
  ADD PRIMARY KEY (`id`);

--
-- Index pour la table `stocks`
--
ALTER TABLE `stocks`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `site_id` (`site_id`,`batch_id`),
  ADD KEY `batch_id` (`batch_id`);

--
-- Index pour la table `stock_movements`
--
ALTER TABLE `stock_movements`
  ADD PRIMARY KEY (`id`),
  ADD KEY `stock_id` (`stock_id`),
  ADD KEY `sale_item_id` (`sale_item_id`),
  ADD KEY `shipment_item_id` (`shipment_item_id`);

--
-- Index pour la table `suppliers`
--
ALTER TABLE `suppliers`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `official_code` (`official_code`);

--
-- Index pour la table `temperature_readings`
--
ALTER TABLE `temperature_readings`
  ADD PRIMARY KEY (`id`),
  ADD KEY `site_id` (`site_id`),
  ADD KEY `shipment_id` (`shipment_id`);

--
-- Index pour la table `transport_modes`
--
ALTER TABLE `transport_modes`
  ADD PRIMARY KEY (`id`);

--
-- Index pour la table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`),
  ADD KEY `site_id` (`site_id`),
  ADD KEY `supplier_id` (`supplier_id`);

--
-- AUTO_INCREMENT pour les tables déchargées
--

--
-- AUTO_INCREMENT pour la table `alerts`
--
ALTER TABLE `alerts`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `audit_logs`
--
ALTER TABLE `audit_logs`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `batches`
--
ALTER TABLE `batches`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `orders`
--
ALTER TABLE `orders`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `order_items`
--
ALTER TABLE `order_items`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `products`
--
ALTER TABLE `products`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `quality_issues`
--
ALTER TABLE `quality_issues`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `recalls`
--
ALTER TABLE `recalls`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `recommendations`
--
ALTER TABLE `recommendations`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `sales`
--
ALTER TABLE `sales`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `sale_items`
--
ALTER TABLE `sale_items`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `shipments`
--
ALTER TABLE `shipments`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `shipment_items`
--
ALTER TABLE `shipment_items`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `sites`
--
ALTER TABLE `sites`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `stocks`
--
ALTER TABLE `stocks`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `stock_movements`
--
ALTER TABLE `stock_movements`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `suppliers`
--
ALTER TABLE `suppliers`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `temperature_readings`
--
ALTER TABLE `temperature_readings`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `transport_modes`
--
ALTER TABLE `transport_modes`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT pour la table `users`
--
ALTER TABLE `users`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT;

--
-- Contraintes pour les tables déchargées
--

--
-- Contraintes pour la table `alerts`
--
ALTER TABLE `alerts`
  ADD CONSTRAINT `alerts_ibfk_1` FOREIGN KEY (`stock_id`) REFERENCES `stocks` (`id`),
  ADD CONSTRAINT `alerts_ibfk_2` FOREIGN KEY (`recall_id`) REFERENCES `recalls` (`id`),
  ADD CONSTRAINT `alerts_ibfk_3` FOREIGN KEY (`shipment_id`) REFERENCES `shipments` (`id`),
  ADD CONSTRAINT `alerts_ibfk_4` FOREIGN KEY (`temperature_reading_id`) REFERENCES `temperature_readings` (`id`);

--
-- Contraintes pour la table `alert_recipients`
--
ALTER TABLE `alert_recipients`
  ADD CONSTRAINT `alert_recipients_ibfk_1` FOREIGN KEY (`alert_id`) REFERENCES `alerts` (`id`),
  ADD CONSTRAINT `alert_recipients_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`);

--
-- Contraintes pour la table `audit_logs`
--
ALTER TABLE `audit_logs`
  ADD CONSTRAINT `audit_logs_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`);

--
-- Contraintes pour la table `batches`
--
ALTER TABLE `batches`
  ADD CONSTRAINT `batches_ibfk_1` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`),
  ADD CONSTRAINT `batches_ibfk_2` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`);

--
-- Contraintes pour la table `orders`
--
ALTER TABLE `orders`
  ADD CONSTRAINT `orders_ibfk_1` FOREIGN KEY (`site_id`) REFERENCES `sites` (`id`),
  ADD CONSTRAINT `orders_ibfk_2` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`);

--
-- Contraintes pour la table `order_items`
--
ALTER TABLE `order_items`
  ADD CONSTRAINT `order_items_ibfk_1` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`),
  ADD CONSTRAINT `order_items_ibfk_2` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`);

--
-- Contraintes pour la table `quality_issues`
--
ALTER TABLE `quality_issues`
  ADD CONSTRAINT `quality_issues_ibfk_1` FOREIGN KEY (`batch_id`) REFERENCES `batches` (`id`);

--
-- Contraintes pour la table `recalls`
--
ALTER TABLE `recalls`
  ADD CONSTRAINT `recalls_ibfk_1` FOREIGN KEY (`batch_id`) REFERENCES `batches` (`id`),
  ADD CONSTRAINT `recalls_ibfk_2` FOREIGN KEY (`quality_issue_id`) REFERENCES `quality_issues` (`id`),
  ADD CONSTRAINT `recalls_ibfk_3` FOREIGN KEY (`triggered_by`) REFERENCES `users` (`id`);

--
-- Contraintes pour la table `recommendations`
--
ALTER TABLE `recommendations`
  ADD CONSTRAINT `recommendations_ibfk_1` FOREIGN KEY (`shipment_id`) REFERENCES `shipments` (`id`),
  ADD CONSTRAINT `recommendations_ibfk_2` FOREIGN KEY (`transport_mode_id`) REFERENCES `transport_modes` (`id`),
  ADD CONSTRAINT `recommendations_ibfk_3` FOREIGN KEY (`reviewed_by`) REFERENCES `users` (`id`);

--
-- Contraintes pour la table `sales`
--
ALTER TABLE `sales`
  ADD CONSTRAINT `sales_ibfk_1` FOREIGN KEY (`site_id`) REFERENCES `sites` (`id`);

--
-- Contraintes pour la table `sale_items`
--
ALTER TABLE `sale_items`
  ADD CONSTRAINT `sale_items_ibfk_1` FOREIGN KEY (`sale_id`) REFERENCES `sales` (`id`),
  ADD CONSTRAINT `sale_items_ibfk_2` FOREIGN KEY (`stock_id`) REFERENCES `stocks` (`id`);

--
-- Contraintes pour la table `shipments`
--
ALTER TABLE `shipments`
  ADD CONSTRAINT `shipments_ibfk_1` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`),
  ADD CONSTRAINT `shipments_ibfk_2` FOREIGN KEY (`origin_site_id`) REFERENCES `sites` (`id`),
  ADD CONSTRAINT `shipments_ibfk_3` FOREIGN KEY (`destination_site_id`) REFERENCES `sites` (`id`),
  ADD CONSTRAINT `shipments_ibfk_4` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`),
  ADD CONSTRAINT `shipments_ibfk_5` FOREIGN KEY (`carrier_user_id`) REFERENCES `users` (`id`),
  ADD CONSTRAINT `shipments_ibfk_6` FOREIGN KEY (`transport_mode_id`) REFERENCES `transport_modes` (`id`);

--
-- Contraintes pour la table `shipment_items`
--
ALTER TABLE `shipment_items`
  ADD CONSTRAINT `shipment_items_ibfk_1` FOREIGN KEY (`shipment_id`) REFERENCES `shipments` (`id`),
  ADD CONSTRAINT `shipment_items_ibfk_2` FOREIGN KEY (`batch_id`) REFERENCES `batches` (`id`);

--
-- Contraintes pour la table `stocks`
--
ALTER TABLE `stocks`
  ADD CONSTRAINT `stocks_ibfk_1` FOREIGN KEY (`site_id`) REFERENCES `sites` (`id`),
  ADD CONSTRAINT `stocks_ibfk_2` FOREIGN KEY (`batch_id`) REFERENCES `batches` (`id`);

--
-- Contraintes pour la table `stock_movements`
--
ALTER TABLE `stock_movements`
  ADD CONSTRAINT `stock_movements_ibfk_1` FOREIGN KEY (`stock_id`) REFERENCES `stocks` (`id`),
  ADD CONSTRAINT `stock_movements_ibfk_2` FOREIGN KEY (`sale_item_id`) REFERENCES `sale_items` (`id`),
  ADD CONSTRAINT `stock_movements_ibfk_3` FOREIGN KEY (`shipment_item_id`) REFERENCES `shipment_items` (`id`);

--
-- Contraintes pour la table `temperature_readings`
--
ALTER TABLE `temperature_readings`
  ADD CONSTRAINT `temperature_readings_ibfk_1` FOREIGN KEY (`site_id`) REFERENCES `sites` (`id`),
  ADD CONSTRAINT `temperature_readings_ibfk_2` FOREIGN KEY (`shipment_id`) REFERENCES `shipments` (`id`);

--
-- Contraintes pour la table `users`
--
ALTER TABLE `users`
  ADD CONSTRAINT `users_ibfk_1` FOREIGN KEY (`site_id`) REFERENCES `sites` (`id`),
  ADD CONSTRAINT `users_ibfk_2` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`);
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
