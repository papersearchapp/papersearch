import { NavigationMenu as Menu } from "@base-ui/react/navigation-menu";
import { useRef } from "react";
import type { navigation } from "./navigation";

export function NavigationMenu({
  menus,
  pricing,
  name,
}: ReturnType<typeof navigation>) {
  const root = useRef<HTMLElement>(null);
  return (
    <Menu.Root
      aria-label={name}
      className="navigation"
      closeDelay={120}
      ref={root}
    >
      <Menu.List className="menu-list">
        {menus.map((menu) => (
          <Menu.Item key={menu.title}>
            <Menu.Trigger className="nav-item">
              {menu.title}
              <svg
                aria-hidden="true"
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
            <Menu.Content className="menu-content">
              {menu.groups.map((group) => (
                <section key={group.title}>
                  <h2>{group.title}</h2>
                  {group.links.map((link) => (
                    <Menu.Link href={link.href} key={link.href}>
                      {link.title}
                      {link.href.startsWith("https://") && (
                        <svg
                          aria-hidden="true"
                          fill="none"
                          height="16"
                          viewBox="0 0 16 16"
                          width="16"
                        >
                          <path
                            d="M3 13 13 3M4 3h9v9"
                            stroke="currentColor"
                            strokeWidth="1.3"
                          />
                        </svg>
                      )}
                    </Menu.Link>
                  ))}
                </section>
              ))}
            </Menu.Content>
          </Menu.Item>
        ))}
        <Menu.Item>
          <Menu.Link className="nav-item" href={pricing.href}>
            {pricing.title}
          </Menu.Link>
        </Menu.Item>
      </Menu.List>
      <Menu.Portal>
        <Menu.Positioner
          anchor={root}
          className="menu-position"
          collisionPadding={0}
        >
          <Menu.Popup className="menu-popup">
            <Menu.Viewport />
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
