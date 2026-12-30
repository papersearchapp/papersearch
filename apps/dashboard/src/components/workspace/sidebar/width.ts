export const minWidth = 220;
export const maxWidth = 420;
export const defaultWidth = 284;
export const storageKey = "pilot.sidebarWidth";

export const initializeSidebarWidth = `try {
  const width = Number(localStorage.getItem("${storageKey}"));
  if (width >= ${minWidth} && width <= ${maxWidth}) {
    document.documentElement.style.setProperty("--pilot-sidebar-width", width + "px");
  }
} catch {}`;
