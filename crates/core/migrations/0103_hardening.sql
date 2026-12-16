CREATE FUNCTION end_logins_of(target BIGINT) RETURNS VOID AS $$
BEGIN
    DELETE FROM login_sessions WHERE user_id = target;
    UPDATE users SET remember_token = NULL WHERE id = target AND remember_token IS NOT NULL;
END;
$$ LANGUAGE plpgsql;

CREATE FUNCTION factor_added() RETURNS TRIGGER AS $$
BEGIN
    PERFORM end_logins_of(NEW.user_id);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER totp_confirmed_ends_logins AFTER UPDATE ON user_security
    FOR EACH ROW WHEN (OLD.totp_confirmed_at IS NULL AND NEW.totp_confirmed_at IS NOT NULL)
    EXECUTE FUNCTION factor_added();
CREATE TRIGGER passkey_added_ends_logins AFTER INSERT ON passkeys
    FOR EACH ROW EXECUTE FUNCTION factor_added();

CREATE TRIGGER settings_auth_changed AFTER INSERT OR UPDATE OR DELETE ON settings
    FOR EACH STATEMENT EXECUTE FUNCTION notify_auth();

ALTER TABLE oidc_providers ADD COLUMN provider_handles_second_factor BOOLEAN NOT NULL DEFAULT FALSE;
