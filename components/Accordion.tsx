"use client";
import { useId, useState, type ReactNode } from "react";
import { Icon } from "./Icons";

export function Accordion({
  className,
  items,
}: {
  className: string;
  items: { title: string; content: ReactNode }[];
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const id = useId();

  return (
    <div className={className}>
      {items.map(({ title, content }, index) => {
        const open = openIndex === index;
        const panelId = `${id}-${index}`;

        return (
          <section className="accordion" key={panelId}>
            <h2>
              <button
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpenIndex((current) => current === index ? null : index)}
              >
                {title}
                <Icon name={open ? "minus" : "plus"} />
              </button>
            </h2>
            <div
              className={open ? "accordion-panel open" : "accordion-panel"}
              id={panelId}
              inert={!open}
              aria-hidden={!open}
            >
              <div>
                <div className="accordion-copy">{content}</div>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
