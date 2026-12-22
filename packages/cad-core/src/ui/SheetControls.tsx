import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Input } from "../components/ui/input";
import { PanelCollapse, PanelField } from "../components/ui/panel";
import { SelectNative } from "../components/ui/select-native";
import type { SheetOrientation, SheetSize, TitleBlock } from "../domain/types";
import { DEFAULT_SHEET } from "../domain/types";
import { useMessages } from "../i18n";
import { useCadStore } from "../store/cadStore";

const SIZES: SheetSize[] = ["A4", "A3", "A2", "A1", "Letter", "Legal"];

type FieldKey = keyof TitleBlock;

const FIELD_GROUPS: { id: string; headingKey: string; fields: [FieldKey, string][] }[] =
  [
    {
      id: "top",
      headingKey: "topStrip",
      fields: [
        ["zulAbw", "Zul. Abw."],
        ["surface", "Oberfl."],
        ["scale", "Maßstab"],
      ],
    },
    {
      id: "signatures",
      headingKey: "signatures",
      fields: [
        ["bearb", "Bearb."],
        ["bearbDate", "Bearb. date"],
        ["gepr", "Gepr."],
        ["geprDate", "Gepr. date"],
        ["norm", "Norm"],
        ["normDate", "Norm date"],
      ],
    },
    {
      id: "identification",
      headingKey: "identification",
      fields: [
        ["title", "Benennung"],
        ["drawingNo", "Zeichnungsnummer"],
        ["replaces", "Ersatz für"],
        ["replacedBy", "Ersetzt durch"],
        ["revision", "Rev"],
        ["sheet", "Blatt"],
        ["company", "Company"],
      ],
    },
  ];

/** Paper / title-block controls (Inspector + StatusBar friendly). */
export function SheetControls() {
  const doc = useCadStore((s) => s.doc);
  const setSheet = useCadStore((s) => s.setSheet);
  const sheet = doc.sheet ?? DEFAULT_SHEET();
  const msg = useMessages();
  const [open, setOpen] = useState<Record<string, boolean>>({
    top: false,
    signatures: false,
    identification: false,
  });

  const toggle = (id: string) =>
    setOpen((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <PanelCollapse title={msg.ui.sheet} className="sheet-controls border-b border-[var(--line)] mb-1">
      <PanelField label={msg.ui.view} className="px-0">
        <SelectNative
          value={sheet.mode}
          onChange={(e) =>
            setSheet({
              mode: e.target.value as "infinite" | "document",
            })
          }
        >
          <option value="infinite">{msg.ui.infinite}</option>
          <option value="document">{msg.ui.documentView}</option>
        </SelectNative>
      </PanelField>
      {sheet.mode === "document" && (
        <>
          <div className="inspector-pair">
            <PanelField label={msg.ui.sheet} className="px-0">
              <SelectNative
                value={sheet.size}
                onChange={(e) =>
                  setSheet({ size: e.target.value as SheetSize })
                }
              >
                {SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </SelectNative>
            </PanelField>
            <PanelField label={msg.ui.orientation} className="px-0">
              <SelectNative
                value={sheet.orientation ?? "portrait"}
                onChange={(e) =>
                  setSheet({
                    orientation: e.target.value as SheetOrientation,
                  })
                }
              >
                <option value="portrait">{msg.ui.portrait}</option>
                <option value="landscape">{msg.ui.landscape}</option>
              </SelectNative>
            </PanelField>
          </div>
          <div className="inspector-pair">
            <PanelField label={msg.ui.titleBlock} className="px-0">
              <label className="inspector-check">
                <input
                  type="checkbox"
                  className="h-3 w-3 rounded border-[var(--line)] accent-[var(--accent)]"
                  checked={sheet.showTitleBlock}
                  onChange={(e) =>
                    setSheet({ showTitleBlock: e.target.checked })
                  }
                />
                {msg.ui.showOnSheet}
              </label>
            </PanelField>
            <PanelField label="Multiview" className="px-0">
              <label className="inspector-check">
                <input
                  type="checkbox"
                  className="h-3 w-3 rounded border-[var(--line)] accent-[var(--accent)]"
                  checked={!!sheet.multiview}
                  onChange={(e) =>
                    setSheet({ multiview: e.target.checked || undefined })
                  }
                />
                Top / Front / Side
              </label>
            </PanelField>
          </div>
          {sheet.showTitleBlock && (
            <div className="title-block-fields">
              {FIELD_GROUPS.map((g) => {
                const isOpen = !!open[g.id];
                const heading = msg.ui[g.headingKey] ?? g.headingKey;
                return (
                  <div key={g.id} className="title-block-group">
                    <button
                      type="button"
                      className="title-block-group-toggle"
                      aria-expanded={isOpen}
                      onClick={() => toggle(g.id)}
                    >
                      {isOpen ? (
                        <ChevronDown size={12} aria-hidden />
                      ) : (
                        <ChevronRight size={12} aria-hidden />
                      )}
                      <span className="title-block-group-label">{heading}</span>
                    </button>
                    {isOpen && (
                      <div className="title-block-group-body">
                        {g.fields.map(([key, label]) => (
                          <PanelField key={key} label={label} className="px-0">
                            <Input
                              value={sheet.titleBlock[key] ?? ""}
                              onChange={(e) =>
                                setSheet({
                                  titleBlock: {
                                    ...sheet.titleBlock,
                                    [key]: e.target.value,
                                  },
                                })
                              }
                            />
                          </PanelField>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </PanelCollapse>
  );
}
