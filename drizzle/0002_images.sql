CREATE TABLE cms_images (
  id TEXT PRIMARY KEY NOT NULL,
  filename TEXT NOT NULL,
  width INTEGER NOT NULL CHECK(width BETWEEN 1 AND 1920),
  height INTEGER NOT NULL CHECK(height BETWEEN 1 AND 1920),
  thumbnail_width INTEGER NOT NULL CHECK(thumbnail_width BETWEEN 1 AND 480),
  bytes INTEGER NOT NULL CHECK(bytes > 0),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  state TEXT NOT NULL CHECK(state IN ('pending','ready','deleting'))
);
--> statement-breakpoint
CREATE VIEW cms_image_usage AS
WITH retained AS (SELECT id FROM releases ORDER BY rowid DESC LIMIT 40),
linked AS (
  SELECT item_id,revision_id,'draft' AS source FROM drafts
  UNION ALL
  SELECT i.item_id,i.revision_id,CASE WHEN a.release_id IS NULL THEN 'history' ELSE 'published' END
  FROM release_items i LEFT JOIN active_release a ON a.release_id=i.release_id
  WHERE a.release_id IS NOT NULL OR i.release_id IN (SELECT id FROM retained)
),
refs AS (
  SELECT l.item_id,l.source,j.key AS field,j.value AS reference,
    COALESCE(json_extract(r.payload,'$.archived'),0) AS hidden
  FROM linked l JOIN revisions r ON r.id=l.revision_id, json_each(r.payload) j
  WHERE j.key IN ('uploadedImage','previousImage')
    AND (j.key!='previousImage' OR l.source!='history')
)
SELECT substr(reference,7) AS id,item_id,source,field,hidden FROM refs WHERE substr(reference,1,6)='image:';
--> statement-breakpoint
CREATE TRIGGER cms_image_revision_insert BEFORE INSERT ON revisions
WHEN EXISTS (
  SELECT 1 FROM json_each(NEW.payload) j WHERE j.key IN ('uploadedImage','previousImage') AND substr(j.value,1,6)='image:'
    AND NOT EXISTS (SELECT 1 FROM cms_images i WHERE i.id=substr(j.value,7) AND i.state='ready')
)
BEGIN SELECT RAISE(ABORT,'Image is unavailable'); END;
--> statement-breakpoint
CREATE TRIGGER cms_image_release_insert BEFORE INSERT ON release_items
WHEN EXISTS (
  SELECT 1 FROM revisions r, json_each(r.payload) j WHERE r.id=NEW.revision_id
    AND j.key='uploadedImage' AND substr(j.value,1,6)='image:'
    AND NOT EXISTS (SELECT 1 FROM cms_images i WHERE i.id=substr(j.value,7) AND i.state='ready')
)
BEGIN SELECT RAISE(ABORT,'Image is unavailable'); END;
