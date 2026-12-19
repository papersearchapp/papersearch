import { NavigationMenu as Menu } from "@base-ui/react/navigation-menu";
import { useRef } from "react";
import type { navigation } from "../../lib/navigation";

const item =
  "group pointer-events-auto flex min-h-9.5 cursor-pointer items-center justify-center gap-[7px] rounded-full px-3.5 text-[15px] font-[480] hover:bg-(--hover) data-popup-open:bg-(--hover)";

export function NavigationMenu({
  menus,
  pricing,
  name,
}: ReturnType<typeof navigation>) {
  const root = useRef<HTMLElement>(null);
  return (
    <Menu.Root
      aria-label={name}
      className="ml-auto flex min-h-18 items-center max-[961px]:hidden"
      closeDelay={120}
      ref={root}
    >
      <Menu.List className="flex items-center gap-1">
        {menus.map((menu) => (
          <Menu.Item key={menu.title}>
            <Menu.Trigger className={item}>
              {menu.title}
              <svg
                aria-hidden="true"
                className="text-sub group-data-popup-open:rotate-180 group-data-popup-open:text-inherit motion-safe:transition-transform motion-safe:duration-160"
                fill="none"
                height="12"
                viewBox="0 0 12 12"
                width="12"
              >
                <path
                  d="m2 4 4 4 4-4"
                  stroke="currentColor"
                  strokeWidth="1.4"
                />
              </svg>
            </Menu.Trigger>
            <Menu.Content className="menu-content grid w-full grid-cols-[repeat(3,minmax(0,22rem))] gap-6 px-(--gutter) pt-8 pb-12.5">
              {menu.groups.map((group) => (
                <section key={group.title}>
                  <h2 className="text-sub mb-2.5 text-[14px]">{group.title}</h2>
                  {group.links.map((link) => (
                    <Menu.Link
                      className="flex min-h-9.5 w-fit items-center gap-1.5 text-[19px] tracking-[-0.02em] underline-offset-4 hover:underline"
                      href={link.href}
                      key={link.href}
                    >
                      {link.title}
                    </Menu.Link>
                  ))}
                </section>
              ))}
            </Menu.Content>
          </Menu.Item>
        ))}
        <Menu.Item>
          <Menu.Link className={item} href={pricing.href}>
            {pricing.title}
          </Menu.Link>
        </Menu.Item>
      </Menu.List>
      <Menu.Portal>
        <Menu.Positioner
          anchor={root}
          className="z-10 w-full"
          collisionPadding={0}
        >
          <Menu.Popup className="menu-popup border-line bg-surface h-[var(--popup-height,auto)] max-h-(--available-height) overflow-clip border-b">
            <Menu.Viewport className="relative max-h-[calc(var(--available-height)-1px)] overflow-x-hidden overflow-y-auto" />
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
