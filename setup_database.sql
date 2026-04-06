-- =============================================================
--  FlavourNest – AWS RDS (MySQL 8.x) Database Setup
--  Run this file once after creating your RDS instance.
--  mysql -h <your-rds-endpoint> -u admin -p < setup_database.sql
-- =============================================================

-- 1. Create & select the database
CREATE DATABASE IF NOT EXISTS flavournest
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE flavournest;

-- 2. Drop table if re-running (safe for dev)
DROP TABLE IF EXISTS recipes;

-- 3. Recipes table
CREATE TABLE recipes (
  id           VARCHAR(36)    NOT NULL PRIMARY KEY,   -- UUID string
  name         VARCHAR(200)   NOT NULL,
  cuisine      VARCHAR(80)    DEFAULT '',
  prep_time    SMALLINT       DEFAULT 0,               -- minutes
  ingredients  TEXT           NOT NULL,               -- comma-separated string
  instructions TEXT           NOT NULL,
  image_url    VARCHAR(500)   DEFAULT '',
  rating       DECIMAL(3,1)   DEFAULT 0.0,
  created_at   DATE           NOT NULL,

  -- Full-text index so LIKE queries stay fast
  FULLTEXT INDEX ft_name_ingredients (name, ingredients)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Seed data (6 sample recipes)
INSERT INTO recipes VALUES
(
  '11111111-0000-0000-0000-000000000001',
  'Creamy Garlic Pasta', 'Italian', 20,
  'pasta, garlic, cream, parmesan, butter, olive oil',
  '1. Cook pasta al dente.\n2. Sauté garlic in butter.\n3. Add cream and parmesan.\n4. Toss with pasta and serve.',
  'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=500&q=80',
  4.5, '2024-01-15'
),
(
  '11111111-0000-0000-0000-000000000002',
  'Spicy Chicken Tacos', 'Mexican', 30,
  'chicken, taco shells, onion, tomato, lime, cumin, chili powder',
  '1. Season chicken with cumin and chili.\n2. Cook chicken and shred.\n3. Warm taco shells.\n4. Assemble with toppings.',
  'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=500&q=80',
  4.8, '2024-01-20'
),
(
  '11111111-0000-0000-0000-000000000003',
  'Veggie Stir Fry', 'Asian', 15,
  'broccoli, carrot, soy sauce, ginger, garlic, sesame oil, rice',
  '1. Heat oil in wok.\n2. Stir fry vegetables.\n3. Add soy sauce and ginger.\n4. Serve over rice.',
  'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=500&q=80',
  4.2, '2024-02-01'
),
(
  '11111111-0000-0000-0000-000000000004',
  'Classic Omelette', 'French', 10,
  'eggs, butter, cheese, salt, pepper, herbs',
  '1. Beat eggs with salt and pepper.\n2. Melt butter in pan.\n3. Pour eggs and swirl.\n4. Add cheese and fold.',
  'https://images.unsplash.com/photo-1525351484163-7529414344d8?w=500&q=80',
  4.0, '2024-02-10'
),
(
  '11111111-0000-0000-0000-000000000005',
  'Tomato Basil Soup', 'Italian', 35,
  'tomatoes, basil, onion, garlic, cream, olive oil, vegetable broth',
  '1. Roast tomatoes and garlic.\n2. Sauté onion until soft.\n3. Blend everything together.\n4. Add cream and basil.',
  'https://images.unsplash.com/photo-1547592166-23ac45744acd?w=500&q=80',
  4.6, '2024-02-15'
),
(
  '11111111-0000-0000-0000-000000000006',
  'Banana Pancakes', 'American', 20,
  'banana, eggs, flour, milk, baking powder, butter, maple syrup',
  '1. Mash banana and mix with eggs.\n2. Add flour, milk, baking powder.\n3. Cook on buttered griddle.\n4. Serve with maple syrup.',
  'https://images.unsplash.com/photo-1528207776546-365bb710ee93?w=500&q=80',
  4.7, '2024-03-01'
);

-- 5. Verify
SELECT id, name, cuisine, prep_time, rating FROM recipes;
