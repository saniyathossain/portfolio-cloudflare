import { useEffect, useState } from "preact/hooks";
import { postContact, readContactPayload } from "../../lib/contactForm";
import { loadTurnstile, resetTurnstile } from "./turnstile";
import type { ContactModalProps } from "./types";

type FormSettings = Pick<
  ContactModalProps,
  "turnstileSiteKey" | "turnstileScriptUrl" | "resetMs" | "contactEndpoint" | "errorNote"
>;

/** Submit state of the contact form. Opening the modal resets it at once, closing clears it after the animation. */
export function useContactForm(isModalOpen: boolean, settings: FormSettings) {
  const { turnstileSiteKey, turnstileScriptUrl, resetMs, contactEndpoint, errorNote } = settings;
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const reset = () => {
      setSubmitting(false);
      setSuccess(false);
      setFormError("");
    };
    if (isModalOpen) {
      reset();
      loadTurnstile(turnstileSiteKey, turnstileScriptUrl);
      return undefined;
    }
    const timerId = window.setTimeout(reset, resetMs);
    return () => {
      clearTimeout(timerId);
    };
  }, [isModalOpen, turnstileSiteKey, turnstileScriptUrl, resetMs]);

  const submitForm = async (event: SubmitEvent) => {
    event.preventDefault();
    if (submitting) return;
    const form = event.currentTarget as HTMLFormElement;
    setSubmitting(true);
    setFormError("");
    const accepted = await postContact(contactEndpoint, readContactPayload(new FormData(form)));
    setSubmitting(false);
    if (!accepted) {
      setFormError(errorNote);
      return;
    }
    setSuccess(true);
    form.reset();
    resetTurnstile();
  };

  return { submitting, success, formError, submitForm };
}
