import { startTransition, type FormEvent } from "react";

/**
 * Use as <form onSubmit={keepOnError(action)}>. React 19 clears every field of a form that uses action={...} once the
 * action finishes, even when the action only returned an error, so the person would have to type everything again.
 * Submitting through onSubmit keeps what they typed. A form that succeeds resets itself (see the forms that call reset()).
 */
export const keepOnError = (run: (data: FormData) => void) => (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const form = e.currentTarget;
  const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
  startTransition(() => run(new FormData(form, submitter)));
};
