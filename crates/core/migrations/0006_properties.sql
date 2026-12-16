CREATE TABLE node_properties (
    user_id BIGINT NOT NULL REFERENCES users ON DELETE CASCADE,
    node_id BIGINT NOT NULL REFERENCES nodes ON DELETE CASCADE,
    namespace TEXT NOT NULL,
    name TEXT NOT NULL,
    value TEXT NOT NULL,
    PRIMARY KEY (user_id, node_id, namespace, name)
);
CREATE INDEX node_properties_node ON node_properties (node_id);
