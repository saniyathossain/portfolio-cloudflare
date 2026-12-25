import { ShellAction } from "../../enums/ShellAction";
import { IconSlot } from "../shared/IconSlot";
import type { ContactModalProps } from "./types";

export function SuccessPanel({ copy }: { readonly copy: ContactModalProps["success"] }) {
  return (
    <div className="flex flex-col items-center gap-4 py-8 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-full bg-ink text-accent-bright text-2xl">✓</div>
      <h2 className="text-2xl font-semibold">{copy.heading}</h2>
      <p className="max-w-sm text-sm text-ink/60">{copy.message}</p>
      <button type="button" className="pill-btn pill-btn-dark mt-2" data-action={ShellAction.CloseModal}>
        {copy.closeLabel}
      </button>
    </div>
  );
}

/** Covers the form while it is switched off and offers email instead. */
export function UnderConstructionPanel({ copy }: { readonly copy: ContactModalProps }) {
  const notice = copy.underConstruction;
  return (
    <div className="uc-panel" role="status">
      <span className="uc-panel__icon icon-chip icon-chip--md" aria-hidden="true">
        <IconSlot markup={copy.wrenchIconHtml} />
      </span>
      <h3 className="uc-panel__title">{notice.title}</h3>
      <p className="uc-panel__msg">{notice.message}</p>
      <a className="pill-btn pill-btn-dark uc-panel__cta" href={`mailto:${copy.email}`}>
        <span>{notice.mailLabel}</span>
        <span className="pill-btn__icon" aria-hidden="true">
          <IconSlot markup={copy.mailIconHtml} />
        </span>
      </a>
    </div>
  );
}
