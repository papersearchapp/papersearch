import { createFileRoute } from "@tanstack/react-router";
import { ExampleCollection } from "../../library/example-collection";
export const Route = createFileRoute("/_workspace/folder/$folder/{-$topic}")({
  staticData: { section: "folders" },
  component: () => <ExampleCollection />,
});
