import type { JSX } from "preact";
import FadeError from "../FadeError";
import { IconSlot } from "../shared/IconSlot";
import type { ContactModalProps, FieldCopy } from "./types";

interface ModalFieldProps {
  readonly copy: FieldCopy;
  readonly id: string;
  readonly children: JSX.Element;
}

function ModalField({ copy, id, children }: ModalFieldProps) {
  return (
    <div className="modal-field">
      <label htmlFor={id}>
        <IconSlot markup={copy.iconHtml} />
        <span>{copy.label}</span>
      </label>
      {children}
    </div>
  );
}

interface ContactFormProps {
  readonly copy: ContactModalProps;
  readonly submitting: boolean;
  readonly formError: string;
  readonly onSubmit: (event: SubmitEvent) => Promise<void>;
}

export function ContactForm({ copy, submitting, formError, onSubmit }: ContactFormProps) {
  const { name, email, project } = copy.fields;
  return (
    <form
      className="flex flex-col gap-4 modal-form"
      onSubmit={(event) => {
        void onSubmit(event);
      }}
      inert={copy.underConstruction.enabled}
    >
      <ModalField copy={name} id="f-name">
        <input id="f-name" name="name" type="text" required placeholder={name.placeholder} autoComplete="name" />
      </ModalField>
      <ModalField copy={email} id="f-email">
        <input id="f-email" name="email" type="email" required placeholder={email.placeholder} autoComplete="email" />
      </ModalField>
      <ModalField copy={project} id="f-project">
        <textarea id="f-project" name="project" rows={4} required placeholder={project.placeholder} />
      </ModalField>
      <div className="hp-field" aria-hidden="true">
        <label htmlFor="f-company">{copy.honeypotLabel}</label>
        <input id="f-company" name="company" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <div
        className="cf-turnstile"
        data-sitekey={copy.turnstileSiteKey}
        data-theme="light"
        hidden={!copy.turnstileSiteKey}
      />
      <FadeError
        message={formError}
        className="modal-error"
        transitionPrefix="modal-error"
        enterMs={copy.errorEnterMs}
        leaveMs={copy.errorLeaveMs}
      />
      <div className="modal-footer-row mt-2">
        <p className="text-xs text-ink/45">{copy.footerNote}</p>
        <button type="submit" className="pill-btn pill-btn-dark" disabled={submitting}>
          <span>{submitting ? copy.submittingLabel : copy.submitLabel}</span>
          <span className="pill-btn__icon" aria-hidden="true">
            <span dangerouslySetInnerHTML={{ __html: copy.arrowIconHtml }} />
          </span>
        </button>
      </div>
    </form>
  );
}
