"use client";

import CodeBlock from "@/components/code-block";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useIconPicker } from "@/hooks/use-icon-picker";
import useIsMounted from "@/hooks/use-is-mounted";
import { buildUrl, cn } from "@/lib/utils";
import type { TIcon } from "@/global";
import {
  IconCheck,
  IconMoonFill,
  IconSunFill,
  IconTrash,
  IconX,
} from "justd-icons";
import Image from "next/image";
import { parseAsString, parseAsStringEnum, useQueryState } from "nuqs";
import { useCallback, useEffect, useRef, useState } from "react";
import IconDownloader from "./icon-downloader";
import { env } from "@/env";

const headingStyles =
  "[&_h3]:mb-4 [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:tracking-tight [&_h3]:scroll-m-20";

const getVisualIndex = (index: number, from: number, to: number) => {
  if (index === from) return to;
  if (from < to && index > from && index <= to) return index - 1;
  if (from > to && index >= to && index < from) return index + 1;
  return index;
};

const reorderIcons = (icons: TIcon[], from: number, to: number) => {
  const next = [...icons];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
};

const IconPicker = () => {
  const isMounted = useIsMounted();
  const [activeTab, setActiveTab] = useQueryState(
    "tab",
    parseAsStringEnum<"icons" | "output">(["icons", "output"]).withDefault(
      "icons"
    )
  );
  const [searchTerm, setSearchTerm] = useQueryState(
    "q",
    parseAsString.withDefault("")
  );
  const { state, dispatch } = useIconPicker();
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [floatingPos, setFloatingPos] = useState<{ x: number; y: number } | null>(
    null
  );
  const [dragTileSize, setDragTileSize] = useState(48);
  const isDraggingOutside = draggedIndex !== null && dropIndex === null;
  const [selectionDrag, setSelectionDrag] = useState<{
    mode: "select" | "deselect";
    ids: Set<string>;
  } | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const previewBoxRef = useRef<HTMLDivElement>(null);
  const slotOffsetsRef = useRef<{ left: number; top: number }[]>([]);
  const pointerDragRef = useRef<{
    from: number;
    pointerId: number;
    startX: number;
    startY: number;
    active: boolean;
  } | null>(null);
  const selectionDragRef = useRef<{
    mode: "select" | "deselect";
    startX: number;
    startY: number;
    active: boolean;
    ids: Set<string>;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const selectedIdsRef = useRef<Set<string>>(
    new Set(state.selectedIcons.map((i) => i.iconId))
  );
  selectedIdsRef.current = new Set(state.selectedIcons.map((i) => i.iconId));
  const selectedIconsRef = useRef(state.selectedIcons);
  selectedIconsRef.current = state.selectedIcons;
  const displayedSelectedIds = selectionDrag
    ? selectionDrag.mode === "select"
      ? new Set([...selectedIdsRef.current, ...selectionDrag.ids])
      : new Set(
        [...selectedIdsRef.current].filter(
          (id) => !selectionDrag.ids.has(id)
        )
      )
    : selectedIdsRef.current;

  const getSlotIndexAtPoint = useCallback((clientX: number, clientY: number) => {
    const grid = gridRef.current;
    if (!grid) return -1;

    const rect = grid.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const slots = Array.from(grid.children) as HTMLElement[];

    let nearest = -1;
    let nearestDistance = Infinity;
    slots.forEach((slot, index) => {
      const distance = Math.hypot(
        x - (slot.offsetLeft + slot.offsetWidth / 2),
        y - (slot.offsetTop + slot.offsetHeight / 2)
      );
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = index;
      }
    });
    return nearest;
  }, []);

  const handleTilePointerDown = (
    index: number,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if (e.button !== 0) return;
    pointerDragRef.current = {
      from: index,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      active: false,
    };
  };

  // Pointer-based reordering inside the preview box; release outside to remove
  useEffect(() => {
    const isInsideBox = (x: number, y: number) => {
      const rect = previewBoxRef.current?.getBoundingClientRect();
      return (
        !!rect &&
        x >= rect.left &&
        x <= rect.right &&
        y >= rect.top &&
        y <= rect.bottom
      );
    };

    const clearDrag = () => {
      pointerDragRef.current = null;
      setDraggedIndex(null);
      setDropIndex(null);
      setFloatingPos(null);
    };

    const handlePointerMove = (e: PointerEvent) => {
      const drag = pointerDragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;

      if (!drag.active) {
        if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 8) {
          return;
        }
        drag.active = true;
        const slots = Array.from(gridRef.current?.children ?? []) as HTMLElement[];
        slotOffsetsRef.current = slots.map((slot) => ({
          left: slot.offsetLeft,
          top: slot.offsetTop,
        }));
        setDragTileSize(slots[drag.from]?.getBoundingClientRect().width ?? 48);
        setDraggedIndex(drag.from);
      }

      e.preventDefault();
      setFloatingPos({ x: e.clientX, y: e.clientY });

      if (!isInsideBox(e.clientX, e.clientY)) {
        setDropIndex(null);
        return;
      }
      setDropIndex(getSlotIndexAtPoint(e.clientX, e.clientY));
    };

    const handlePointerUp = (e: PointerEvent) => {
      const drag = pointerDragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;
      const { active, from } = drag;
      pointerDragRef.current = null;

      if (!active) return;

      if (!isInsideBox(e.clientX, e.clientY)) {
        dispatch({
          type: "SET_SELECTED_ICONS",
          payload: selectedIconsRef.current.filter((_, i) => i !== from),
        });
      } else {
        const to = getSlotIndexAtPoint(e.clientX, e.clientY);
        if (to !== -1 && from !== to) {
          dispatch({
            type: "SET_SELECTED_ICONS",
            payload: reorderIcons(selectedIconsRef.current, from, to),
          });
        }
      }
      setDraggedIndex(null);
      setDropIndex(null);
      setFloatingPos(null);
    };

    window.addEventListener("pointermove", handlePointerMove, {
      passive: false,
    });
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", clearDrag);
    window.addEventListener("blur", clearDrag);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", clearDrag);
      window.removeEventListener("blur", clearDrag);
    };
  }, [dispatch, getSlotIndexAtPoint]);

  useEffect(() => {
    if (searchTerm !== "") {
      const result = state.icons.filter(
        (icon) =>
          icon.iconId.toLowerCase().includes(searchTerm.toLowerCase()) ||
          icon.label.toLowerCase().includes(searchTerm.toLowerCase())
      );
      dispatch({ type: "SET_FILTERED_ICONS", payload: result });
    } else {
      dispatch({ type: "SET_FILTERED_ICONS", payload: state.icons });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, state.icons]);

  // Hold-and-drag selection across icon tiles
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = selectionDragRef.current;
      if (!drag) return;

      if (!drag.active) {
        if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 5) {
          return;
        }
        drag.active = true;
        suppressClickRef.current = true;
      }

      const tile = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest<HTMLElement>("[data-icon-id]");
      const id = tile?.dataset.iconId;

      if (id && !drag.ids.has(id)) {
        drag.ids.add(id);
        setSelectionDrag({ mode: drag.mode, ids: new Set(drag.ids) });
      }
    };

    const handlePointerUp = () => {
      const drag = selectionDragRef.current;
      if (!drag) return;
      selectionDragRef.current = null;

      if (drag.active && drag.ids.size > 0) {
        const current = selectedIdsRef.current;
        const nextIds =
          drag.mode === "select"
            ? new Set([...current, ...drag.ids])
            : new Set([...current].filter((id) => !drag.ids.has(id)));
        dispatch({
          type: "SET_SELECTED_ICONS",
          payload: state.icons.filter((icon) => nextIds.has(icon.iconId)),
        });
      }

      setSelectionDrag(null);
      requestAnimationFrame(() => {
        suppressClickRef.current = false;
      });
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    window.addEventListener("blur", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
      window.removeEventListener("blur", handlePointerUp);
    };
  }, [dispatch, state.icons]);

  // Keyboard shortcuts: Ctrl/Cmd+K to search, Ctrl/Cmd+A to select all icons
  useEffect(() => {
    const handleKeydown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        document.getElementById("icon-search")?.focus();
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        const target = e.target as HTMLElement | null;
        if (
          target?.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "")
        ) {
          return;
        }
        e.preventDefault();
        dispatch({
          type: "SET_SELECTED_ICONS",
          payload: state.filteredIcons,
        });
      }
    };
    window.addEventListener("keydown", handleKeydown);
    return () => window.removeEventListener("keydown", handleKeydown);
  }, [dispatch, state.filteredIcons]);

  return (
    <Tabs
      defaultValue={activeTab}
      value={activeTab}
      onValueChange={(value) => {
        setActiveTab(value as typeof activeTab);
      }}
    >
      <div className="sticky top-0 z-10 py-4 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 border-b border-border/70">
        <div className="flex flex-row items-center self-start justify-between gap-4 flex-wrap">
          <div className="flex flex-row gap-4">
            <div className="relative">
              <Input
                id="icon-search"
                type="search"
                placeholder="Find icons (Ctrl + K)"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value || null);
                  setActiveTab("icons");
                }}
              />
            </div>
            <ThemeToggle />
            <DeselectButton className="hidden md:flex" />
          </div>
          <div className="flex gap-2 md:gap-4">
            <TabsList>
              <TabsTrigger value="icons">Icons</TabsTrigger>
              <TabsTrigger value="output">Output</TabsTrigger>
            </TabsList>
            <DeselectButton className="md:hidden" />
          </div>
        </div>
      </div>
      <TabsContent
        value="icons"
        className="grid grid-cols-3 gap-2 p-2 sm:gap-3 sm:p-3 md:grid-cols-8 xl:grid-cols-10"
        tabIndex={-1}
        asChild
      >
        <main>
          {state.filteredIcons.length > 0 ? (
            state.filteredIcons.map((icon, index) => {
              const isSelected = displayedSelectedIds.has(icon.iconId);

              return (
                <button
                  key={icon.iconId}
                  type="button"
                  data-icon-id={icon.iconId}
                  aria-pressed={isSelected}
                  aria-label={`${icon.label}${isSelected ? " (selected)" : ""}`}
                  className={cn(
                    "group relative flex flex-col items-center justify-center gap-3 rounded-lg border p-3 select-none transition-all duration-150 ease-out",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 focus-visible:ring-offset-2 active:scale-[0.97]",
                    isSelected
                      ? "border-brand bg-brand-soft shadow-sm ring-1 ring-brand/30 hover:border-brand-hover hover:bg-brand-soft-hover"
                      : "border-border bg-card hover:-translate-y-0.5 hover:border-brand-border hover:bg-brand-soft hover:shadow-sm active:bg-brand-soft-hover"
                  )}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    selectionDragRef.current = {
                      mode: selectedIdsRef.current.has(icon.iconId)
                        ? "deselect"
                        : "select",
                      startX: e.clientX,
                      startY: e.clientY,
                      active: false,
                      ids: new Set(),
                    };
                  }}
                  onClick={() => {
                    if (suppressClickRef.current) return;
                    if (selectedIdsRef.current.has(icon.iconId)) {
                      dispatch({
                        type: "SET_SELECTED_ICONS",
                        payload: state.selectedIcons.filter(
                          (i) => i.iconId !== icon.iconId
                        ),
                      });
                    } else {
                      dispatch({
                        type: "SET_SELECTED_ICONS",
                        payload: [...state.selectedIcons, icon],
                      });
                    }
                  }}
                >
                  {isSelected && (
                    <span className="absolute right-1.5 top-1.5 z-[1] flex size-5 items-center justify-center rounded-full bg-brand text-brand-foreground shadow-sm">
                      <IconCheck className="size-3" />
                    </span>
                  )}
                  <Image
                    className="w-16 h-auto transition-transform duration-150 ease-out group-hover:scale-105 group-active:scale-95"
                    src={buildUrl(`${env.NEXT_PUBLIC_BASE_API_URL}/icons`, {
                      i: icon.iconId,
                      theme: state.theme,
                    })}
                    width={64}
                    height={64}
                    alt={`${icon.label} Icon`}
                    loading={index < 30 ? "eager" : "lazy"}
                    priority={index < 30}
                    draggable={false}
                  />

                  <span
                    className={cn(
                      "max-w-full truncate rounded-md px-2 py-0.5 text-sm font-mono transition-colors duration-150",
                      isSelected
                        ? "bg-brand text-brand-foreground"
                        : "bg-secondary text-secondary-foreground group-hover:bg-brand/10 group-hover:text-brand-hover"
                    )}
                  >
                    {icon.label}
                  </span>
                </button>
              );
            })
          ) : (
            <>
              {searchTerm === "" ? (
                <div className="col-span-full text-center py-2 px-4">
                  <p className="leading-7 [&:not(:first-child)]:mt-6">
                    No available icons.
                  </p>
                </div>
              ) : (
                isMounted && <NoSearchResultMessage />
              )}
            </>
          )}
        </main>
      </TabsContent>

      <TabsContent
        value="output"
        className="grid grid-cols-1 gap-8 lg:grid-cols-2"
        tabIndex={-1}
        asChild
      >
        <main>
          <div
            className={cn(
              "order-last lg:order-first flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start",
              headingStyles
            )}
          >
            {[
              {
                label: "URL",
                code: state.generatedUrl,
              },
              {
                label: "Markdown",
                code: `![Tech Stack](${state.generatedUrl})`,
              },
              {
                label: "HTML",
                code: `<img src="${state.generatedUrl}" width="100" height="100" alt="Tech Stack" />`,
              },
            ].map((item) => (
              <div key={item.label}>
                <h3>{item.label}</h3>
                <CodeBlock copyText={item.code}>{item.code}</CodeBlock>
              </div>
            ))}

            <div>
              <h3>Download</h3>
              <div className="flex flex-wrap gap-4">
                <IconDownloader />
              </div>
            </div>
          </div>

          <div className={headingStyles}>
            <h3>Preview</h3>

            <div className="mb-6">
              <Label htmlFor="perline">Perline</Label>
              <Input
                type="number"
                name="perline"
                placeholder="Icon perline"
                min="1"
                max="50"
                onChange={(e) => {
                  const value = parseInt(e.target.value) || 1;
                  dispatch({
                    type: "SET_PERLINE",
                    payload: Math.min(Math.max(value, 1), 50),
                  });
                }}
                defaultValue={state.perline}
                id="perline"
              />
            </div>

            <div
              ref={previewBoxRef}
              className={cn(
                "relative w-full aspect-video rounded-lg border border-border/80 bg-secondary/30 p-4 flex justify-center overflow-y-auto transition-colors select-none",
                draggedIndex !== null && "cursor-grabbing"
              )}
            >
              {state.selectedIcons.length > 0 ? (
                <div className="m-auto w-full">
                  <div
                    ref={gridRef}
                    className="relative grid w-full gap-1"
                    style={{
                      gridTemplateColumns: `repeat(${Math.min(
                        state.perline,
                        state.selectedIcons.length
                      )}, minmax(0, 1fr))`,
                    }}
                  >
                    {state.selectedIcons.map((icon, index) => {
                      const isDragging = draggedIndex !== null;
                      const isDragged = isDragging && draggedIndex === index;
                      const visualIndex =
                        isDragging && dropIndex !== null
                          ? getVisualIndex(index, draggedIndex, dropIndex)
                          : index;
                      const origin = slotOffsetsRef.current[index];
                      const target = slotOffsetsRef.current[visualIndex];
                      const dx = origin && target ? target.left - origin.left : 0;
                      const dy = origin && target ? target.top - origin.top : 0;
                      const transform = isDragged
                        ? `translate(${dx}px, ${dy}px) scale(0.95)`
                        : dx !== 0 || dy !== 0
                          ? `translate(${dx}px, ${dy}px)`
                          : undefined;

                      return (
                        <div
                          key={icon.iconId}
                          onPointerDown={(e) => handleTilePointerDown(index, e)}
                          className={cn(
                            "relative aspect-square w-full rounded-md cursor-grab active:cursor-grabbing transition-[background-color,box-shadow] duration-150 ease-out",
                            isDragging &&
                            "transition-[transform,background-color,box-shadow]",
                            isDragged
                              ? isDraggingOutside
                                ? "z-[2] bg-destructive/5 opacity-50"
                                : "z-[2] bg-brand-soft/70 opacity-70 shadow-sm"
                              : "hover:bg-brand-soft/40"
                          )}
                          style={{ transform }}
                        >
                          {isDragged && (
                            <span
                              className={cn(
                                "pointer-events-none absolute inset-0 rounded-md border-2 border-dashed",
                                isDraggingOutside
                                  ? "border-destructive/60"
                                  : "border-brand"
                              )}
                            />
                          )}
                          <Image
                            src={buildUrl(`${env.NEXT_PUBLIC_BASE_API_URL}/icons`, {
                              i: icon.iconId,
                              theme: state.theme,
                            })}
                            width={40}
                            height={40}
                            alt={`${icon.label} Icon`}
                            className="size-full object-contain"
                            draggable={false}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <Image
                  className="w-full aspect-video rounded-md p-4 object-contain"
                  src={state.generatedUrl}
                  width={592}
                  height={333}
                  alt="Tech Stack Preview"
                />
              )}
            </div>
            {state.selectedIcons.length > 0 && (
              <div
                className="p-4 mt-4 text-sm rounded-lg border border-brand-border/70 bg-brand-soft text-brand-hover"
                role="alert"
              >
                <span className="font-semibold">Tip:</span> Drag icons to
                reorder them, or drag one outside the preview box to remove it.
              </div>
            )}
          </div>
        </main>
      </TabsContent>
      {draggedIndex !== null &&
        floatingPos &&
        state.selectedIcons[draggedIndex] && (
          <>
            <div
              className={cn(
                "pointer-events-none fixed left-0 top-0 z-50 flex items-center justify-center rounded-md bg-background/95 shadow-xl ring-2 transition-transform duration-75 ease-out",
                isDraggingOutside ? "ring-destructive/50" : "ring-brand"
              )}
              style={{
                width: dragTileSize,
                height: dragTileSize,
                transform: `translate3d(${floatingPos.x}px, ${floatingPos.y}px, 0) translate(-50%, -50%)`,
              }}
              aria-hidden
            >
              <Image
                src={buildUrl(`${env.NEXT_PUBLIC_BASE_API_URL}/icons`, {
                  i: state.selectedIcons[draggedIndex].iconId,
                  theme: state.theme,
                })}
                alt=""
                width={40}
                height={40}
                className="size-full object-contain p-0.5"
              />
            </div>
            {isDraggingOutside && (
              <div
                className="pointer-events-none fixed inset-x-0 bottom-8 z-50 flex justify-center animate-in fade-in-0 duration-200 ease-out"
                aria-hidden
              >
                <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-background/95 px-3 py-1.5 text-xs font-medium text-destructive/90 shadow-md">
                  <IconTrash className="size-4" />
                  Release to remove
                </div>
              </div>
            )}
          </>
        )}
    </Tabs>
  );
};

function ThemeToggle() {
  const { state, dispatch } = useIconPicker();

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            aria-pressed={state.theme === "dark"}
            className={cn(
              state.theme === "dark" &&
              "border-brand-border bg-brand-soft text-brand-hover"
            )}
            onClick={() => {
              if (state.theme === "light") {
                dispatch({ type: "SET_THEME", payload: "dark" });
              } else {
                dispatch({ type: "SET_THEME", payload: "light" });
              }
            }}
          >
            {state.theme == "light" ? (
              <IconSunFill className="text-yellow-500 size-4" />
            ) : (
              <IconMoonFill className="size-4" />
            )}
            <span className="sr-only">
              Switch to {state.theme == "light" ? "dark" : "light"} mode
            </span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>Switch to {state.theme == "light" ? "dark" : "light"} mode</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function DeselectButton({ className }: { className?: string }) {
  const { state, dispatch } = useIconPicker();

  return (
    <>
      {state.selectedIcons.length > 0 && (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                className={cn(
                  "group hover:border-destructive/60 hover:bg-destructive/10 hover:text-destructive active:bg-destructive/15",
                  className
                )}
                variant="outline"
                aria-label="Deselect all icons"
                onClick={() =>
                  dispatch({
                    type: "SET_SELECTED_ICONS",
                    payload: [],
                  })
                }
              >
                {`${state.selectedIcons.length} selected`}
                <IconX className="size-4 ml-1 transition-transform group-hover:rotate-90" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Deselect</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
    </>
  );
}

function NoSearchResultMessage() {
  return (
    <div className="col-span-full text-center space-y-2 px-4">
      <p className="leading-7 [&:not(:first-child)]:mt-6">
        Looks like the icon you&apos;re looking for isn&apos;t here.
      </p>
    </div>
  );
}

export default IconPicker;