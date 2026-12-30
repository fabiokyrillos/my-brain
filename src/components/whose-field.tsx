import { VISIBILITIES, type Visibility } from "@/lib/vocab";
import { Icon } from "./icons";

/** Of whom a thing is, "Só meu" or "Nosso": two halves of one track, each always in sight. They are the radio buttons of the browser, so the arrows go from one to the other and a form sends and keeps them as any field. */
export function WhoseField({ value }: { value: Visibility }) {
  return (
    <fieldset key={value} className="col-span-full min-w-0">
      <legend className="sr-only">De quem</legend>
      <div className="flex flex-wrap rounded-panel bg-well p-1">
        {(Object.keys(VISIBILITIES) as Visibility[]).map((one) => (
          <label
            key={one}
            className="press relative flex min-h-control min-w-max flex-1 basis-0 cursor-pointer items-center justify-center gap-1.5 rounded-panel px-3 text-label text-muted has-checked:bg-night has-checked:text-on-night has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
          >
            <input type="radio" name="visibility" value={one} defaultChecked={one === value} className="sr-only" />
            {one === "household" ? <Icon name="pair" size={18} /> : null}
            {VISIBILITIES[one]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
