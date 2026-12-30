CREATE FUNCTION create_private_space() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  space_id text := gen_random_uuid()::text;
BEGIN
  INSERT INTO "space" ("id", "name") VALUES (space_id, 'private');
  INSERT INTO "member" ("userId", "spaceId") VALUES (NEW.id, space_id);
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER create_private_space
AFTER INSERT ON "user"
FOR EACH ROW EXECUTE FUNCTION create_private_space();
