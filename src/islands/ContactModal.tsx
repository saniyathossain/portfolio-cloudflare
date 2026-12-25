import { useStore } from "@nanostores/preact";
import { ShellAction } from "../enums/ShellAction";
import { shellStore } from "../stores/ui";
import { ContactForm } from "./contact/ContactForm";
import { SuccessPanel, UnderConstructionPanel } from "./contact/ContactPanels";
import type { ContactModalProps } from "./contact/types";
import { useContactForm } from "./contact/useContactForm";
import { IconSlot } from "./shared/IconSlot";

/** Contact dialog: request form (POST /api/contact), under-construction panel, success state. */
export default function ContactModal(props: ContactModalProps) {
  const { modalOpen, modalMounted } = useStore(shellStore);
  const { submitting, success, formError, submitForm } = useContactForm(modalOpen, props);
  const isFormOff = props.underConstruction.enabled;

  const formView = (
    <div className={isFormOff ? "modal-form-wrap is-uc" : "modal-form-wrap"}>
      <div className="mb-6 modal-header">
        <h2 id="modal-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {props.heading}
        </h2>
      </div>
      <ContactForm copy={props} submitting={submitting} formError={formError} onSubmit={submitForm} />
      {isFormOff && <UnderConstructionPanel copy={props} />}
    </div>
  );

  return (
    <div
      className={modalOpen ? "modal-backdrop is-open" : "modal-backdrop"}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      data-action={ShellAction.CloseModalBackdrop}
      inert={!modalOpen}
    >
      <div className="modal-panel">
        <div className="modal-titlebar">
          <button
            type="button"
            className="modal-close grid place-items-center rounded-full"
            data-action={ShellAction.CloseModal}
            aria-label={props.closeAriaLabel}
          >
            <IconSlot markup={props.closeIconHtml} />
          </button>
          <p className="modal-titlebar__label">{props.titlebarLabel}</p>
        </div>
        {modalMounted && <div>{success ? <SuccessPanel copy={props.success} /> : formView}</div>}
      </div>
    </div>
  );
}
