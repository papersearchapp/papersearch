import {
  IconAtom as Atom,
  IconLeaf as Leaf,
  IconMountain as Mountain,
  IconPalette as Palette,
} from "@tabler/icons-react";
import alps from "../../../../dashboard/public/examples/0.jpg?url";
import forest from "../../../../dashboard/public/examples/1.jpg?url";
import building from "../../../../dashboard/public/examples/2.jpg?url";
import lake from "../../../../dashboard/public/examples/3.jpg?url";
import sky from "../../../../dashboard/public/examples/4.jpg?url";
import ocean from "../../../../dashboard/public/examples/5.jpg?url";
import clouds from "../../../../dashboard/public/examples/6.jpg?url";
import plant from "../../../../dashboard/public/examples/paper.svg?url";
import poster from "../../../../dashboard/public/examples/poster.svg?url";
import wave from "../../../../dashboard/public/examples/wave.svg?url";
import { m } from "../../paraglide/messages";
import type { Locale } from "../../paraglide/runtime";

export interface Paper {
  due?: string;
  folder: { name: string; icon: typeof Atom; color: string };
  image: string;
  note: string;
  title: string;
}

export function samples(locale: Locale) {
  const o = { locale };
  const folders = [
    { name: m.geography({}, o), icon: Mountain, color: "#428aca" },
    { name: m.physics({}, o), icon: Atom, color: "#976acc" },
    { name: m.arthistory({}, o), icon: Palette, color: "#d57a37" },
    { name: m.biology({}, o), icon: Leaf, color: "#51996b" },
  ];
  const papers: Paper[] = [
    {
      image: alps,
      title: m.sampleTitle0({}, o),
      note: m.sampleTitle0Note({}, o),
      folder: folders[0],
    },
    {
      image: wave,
      due: "2027-01-21",
      title: m.sampleTitle9({}, o),
      note: m.sampleTitle9Note({}, o),
      folder: folders[1],
    },
    {
      image: poster,
      title: m.sampleTitle3({}, o),
      note: m.preview_poster({}, o),
      folder: folders[2],
    },
    {
      image: plant,
      due: "2027-02-08",
      title: m.sampleTitle5({}, o),
      note: m.preview_plant({}, o),
      folder: folders[3],
    },
    {
      image: building,
      title: m.sampleTitle2({}, o),
      note: m.sampleTitle2Note({}, o),
      folder: folders[2],
    },
    {
      image: forest,
      title: m.sampleTitle4({}, o),
      note: m.sampleTitle4Note({}, o),
      folder: folders[3],
    },
    {
      image: sky,
      title: m.sampleTitle6({}, o),
      note: m.sampleTitle6Note({}, o),
      folder: folders[1],
    },
    {
      image: lake,
      title: m.sampleTitle7({}, o),
      note: m.sampleTitle7Note({}, o),
      folder: folders[0],
    },
    {
      image: ocean,
      title: m.sampleTitle8({}, o),
      note: m.preview_ocean({}, o),
      folder: folders[0],
    },
    {
      image: clouds,
      title: m.sampleTitle10({}, o),
      note: m.preview_clouds({}, o),
      folder: folders[0],
    },
  ];
  return { folders, papers };
}
