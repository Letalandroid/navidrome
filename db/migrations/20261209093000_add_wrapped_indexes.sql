-- +goose Up
-- +goose StatementBegin
CREATE INDEX IF NOT EXISTS scrobbles_user_date ON scrobbles (user_id, submission_time);
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
DROP INDEX IF EXISTS scrobbles_user_date;
-- +goose StatementEnd
