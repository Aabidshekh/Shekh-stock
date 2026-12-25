-- Store the source cost layers behind damage write-offs for replacement traceability.
ALTER TABLE damage_records ADD COLUMN source_layers_json TEXT NOT NULL DEFAULT '[]';
