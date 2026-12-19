import { NativeTabs } from "expo-router/native-tabs";
import { useMessages } from "../../libs/locale";

const { Icon, Label: TabLabel } = NativeTabs.Trigger;

export default function TabsLayout() {
  const m = useMessages();
  return (
    <NativeTabs labelStyle={{ fontFamily: "Allo500" }}>
      <NativeTabs.Trigger name="(library)">
        <Icon md="photo_library" sf="photo.fill.on.rectangle.fill" />
        <TabLabel>{m.library({})}</TabLabel>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="upload">
        <Icon md="upload_file" sf="square.and.arrow.up.fill" />
        <TabLabel>{m.upload({})}</TabLabel>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="search" role="search">
        <Icon md="search" sf="magnifyingglass" />
        <TabLabel>{m.search({})}</TabLabel>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
