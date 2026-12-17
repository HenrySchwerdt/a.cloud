ALTER TABLE user_preferences DROP CONSTRAINT user_preferences_key_check;
ALTER TABLE user_preferences ADD CONSTRAINT user_preferences_key_check
    CHECK (key = 'theme' OR key ~ '^notify\.[a-z]{2,24}$');
