import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Check, Search, X } from "lucide-react";
import type { Copy } from "../copy/strings";
import { country, flag, pickerOrder, searchCountries } from "../lib/countries";

export function Flag({ code }: { code: string }) {
  return (
    <Image
      className="flag"
      unoptimized
      alt=""
      width={32}
      height={24}
      src={flag(code)}
    />
  );
}

export default function Picker({
  t,
  selected,
  onPick,
  onClose,
}: {
  t: Copy;
  selected: string;
  onPick: (code: string) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const { list: countries, split } = query.trim()
    ? { list: searchCountries(query, t.locale), split: 0 }
    : pickerOrder(selected, t.locale);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    input.current?.focus();
    return () => node.close();
  }, []);
  function move(index: number) {
    const i = Math.max(0, Math.min(index, countries.length - 1));
    setActive(i);
    document
      .getElementById("choice-" + i)
      ?.scrollIntoView({ block: "nearest" });
  }
  return (
    <dialog
      ref={dialog}
      className="picker"
      aria-labelledby="picker-title"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === dialog.current) onClose();
      }}
    >
      <div>
        <div className="row">
          <h2 id="picker-title">{t.choose}</h2>
          <button className="circle" aria-label={t.close} onClick={onClose}>
            <X />
          </button>
        </div>
        <label className="search">
          <Search size={19} />
          <input
            ref={input}
            role="combobox"
            aria-controls="countries"
            aria-expanded="true"
            aria-autocomplete="list"
            aria-activedescendant={
              countries.length ? "choice-" + active : undefined
            }
            value={query}
            placeholder={t.search}
            aria-label={t.search}
            autoComplete="off"
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
              document.getElementById("countries")?.scrollTo(0, 0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                move(active + (e.key === "ArrowDown" ? 1 : -1));
              }
              if (
                e.key === "Enter" &&
                !e.nativeEvent.isComposing &&
                countries[active]
              )
                onPick(countries[active]);
            }}
          />
        </label>
        <div role="listbox" id="countries" aria-label={t.choose}>
          {countries.map((code, i) => (
            <div
              role="option"
              aria-selected={code === selected}
              key={code}
              id={"choice-" + i}
              className={i === active ? "highlight" : ""}
              data-group={
                split && i === 0
                  ? t.popular
                  : split && i === split
                    ? t.everyone
                    : undefined
              }
              onClick={() => onPick(code)}
            >
              <Flag code={code} />
              {country(code, t.locale)}
              <small>{code}</small>
              {code === selected && <Check size={18} />}
            </div>
          ))}
        </div>
        {!countries.length && <p role="status">{t.none}</p>}
      </div>
    </dialog>
  );
}
