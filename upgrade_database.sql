-- ================================================================
--  FlavourNest – Database Upgrade Script
--  Run this in MySQL Workbench on your existing RDS instance.
--  This adds the youtube_link column to the recipes table.
-- ================================================================

USE flavournest;

-- Add youtube_link column (safe – only adds if it doesn't exist)
ALTER TABLE recipes
  ADD COLUMN IF NOT EXISTS youtube_link VARCHAR(500) DEFAULT '' AFTER rating;

-- Verify the column was added
DESCRIBE recipes;

-- Optional: Update seed recipes with YouTube links
UPDATE recipes SET youtube_link = 'https://www.youtube.com/watch?v=8-_9n4Hm9-w'
  WHERE name = 'Creamy Garlic Pasta';

UPDATE recipes SET youtube_link = 'https://www.youtube.com/watch?v=4eWME9TcCIQ'
  WHERE name = 'Spicy Chicken Tacos';

UPDATE recipes SET youtube_link = 'https://www.youtube.com/watch?v=iYGgHBsThcs'
  WHERE name = 'Veggie Stir Fry';

UPDATE recipes SET youtube_link = 'https://www.youtube.com/watch?v=EOBBCN_WKAE'
  WHERE name = 'Classic Omelette';

UPDATE recipes SET youtube_link = 'https://www.youtube.com/watch?v=FLxCrNTrVyI'
  WHERE name = 'Tomato Basil Soup';

UPDATE recipes SET youtube_link = 'https://www.youtube.com/watch?v=GHoSU1F9LmA'
  WHERE name = 'Banana Pancakes';

-- Confirm all recipes
SELECT id, name, rating, youtube_link FROM recipes;
