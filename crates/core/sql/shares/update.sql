UPDATE shares
SET permissions = $2,
    expires_at = $3,
    password = CASE WHEN $4 THEN $5 ELSE password END
WHERE id = $1
