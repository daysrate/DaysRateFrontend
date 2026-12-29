"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useForm, type Path } from "react-hook-form";
import { z } from "zod";

import { NativeSelect } from "@/components/calculator/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { track } from "@/lib/analytics";
import { ApiError } from "@/lib/api/client";
import { submitContactMessage } from "@/lib/api/endpoints";

export const CONTACT_TOPICS = {
  general: "General question",
  listing: "Listing my institution",
  rate_issue: "A rate or provider looks wrong",
  privacy: "Privacy request",
  press: "Press and partnerships",
  business: "Business enquiry",
  partnership: "Becoming a Days Rate partner",
  data: "Data licensing enquiry",
} as const;

type TopicKey = keyof typeof CONTACT_TOPICS;

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(100, "Use 100 characters or fewer"),
  email: z.string().trim().min(1, "Enter your email address").pipe(z.email("Enter a valid email address")),
  topic: z.enum(Object.keys(CONTACT_TOPICS) as [keyof typeof CONTACT_TOPICS, ...(keyof typeof CONTACT_TOPICS)[]], {
    message: "Choose a topic",
  }),
  message: z.string().trim().min(10, "Tell us a little more (at least 10 characters)").max(5000, "Use 5,000 characters or fewer"),
  website: z.string().optional(),
});

type ContactValues = z.input<typeof contactSchema>;

const FIELD_MAP: Record<string, Path<ContactValues>> = {
  name: "name",
  email: "email",
  msg_subject: "topic",
  message: "message",
};

const fieldClass = "h-12 bg-white px-3 text-base";

export function ContactForm({ topics, defaultTopic = "general" }: { topics?: TopicKey[]; defaultTopic?: TopicKey } = {}) {
  const form = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: "", email: "", topic: defaultTopic, message: "", website: "" },
  });
  const { register, handleSubmit, formState, setError } = form;
  const errors = formState.errors;

  const mutation = useMutation({
    mutationFn: (values: z.output<typeof contactSchema>) =>
      submitContactMessage({
        name: values.name,
        email: values.email,
        msg_subject: CONTACT_TOPICS[values.topic],
        message: values.message,
        website: values.website ?? "",
      }),
    onSuccess: (_data, values) => track("contact_submitted", { topic: values.topic }),
    onError: (error) => {
      // Map backend field errors onto the matching inputs.
      if (error instanceof ApiError && error.status === 400 && error.body && typeof error.body === "object") {
        for (const [key, messages] of Object.entries(error.body as Record<string, unknown>)) {
          const field = FIELD_MAP[key];
          if (field && Array.isArray(messages)) setError(field, { message: String(messages[0]) });
        }
      }
    },
  });

  if (mutation.isSuccess) {
    return (
      <div role="status" className="flex gap-3 rounded-xl border border-border bg-white p-6">
        <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-brand-blue" aria-hidden="true" />
        <div>
          <h2 className="text-lg font-semibold text-navy">Message received</h2>
          <p className="mt-1 text-sm text-cool-grey">Thanks for getting in touch. We&apos;ll reply to the email address you gave us.</p>
        </div>
      </div>
    );
  }

  const generalError =
    mutation.error instanceof ApiError && mutation.error.status === 429
      ? "You've sent several messages recently. Please try again in an hour."
      : mutation.error && !(mutation.error instanceof ApiError && mutation.error.status === 400)
        ? "We couldn't send your message. Please try again."
        : null;

  return (
    <form
      noValidate
      aria-label="Contact form"
      onSubmit={handleSubmit((values) => mutation.mutate(values as z.output<typeof contactSchema>))}
      className="space-y-5 rounded-xl border border-border bg-white p-5 sm:p-6"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="name" label="Your name" error={errors.name?.message}>
          <Input id="name" autoComplete="name" className={fieldClass} aria-invalid={!!errors.name} {...register("name")} />
        </Field>
        <Field id="email" label="Email address" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" className={fieldClass} aria-invalid={!!errors.email} {...register("email")} />
        </Field>
      </div>

      <Field id="topic" label="What is this about?" error={errors.topic?.message}>
        <NativeSelect id="topic" aria-invalid={!!errors.topic} {...register("topic")}>
          {(Object.entries(CONTACT_TOPICS) as [TopicKey, string][]).filter(([value]) => !topics || topics.includes(value)).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </Field>

      <Field
        id="message"
        label="Message"
        hint="Please don't include bank, card or identity details."
        error={errors.message?.message}
      >
        <Textarea id="message" rows={6} className="min-h-36 bg-white px-3 text-base" aria-invalid={!!errors.message} {...register("message")} />
      </Field>

      {/* Honeypot: hidden from people and assistive tech; bots fill it in. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="website">Leave this field empty</label>
        <input id="website" type="text" tabIndex={-1} autoComplete="off" {...register("website")} />
      </div>

      {generalError && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {generalError}
        </p>
      )}

      <Button type="submit" size="lg" className="h-12 w-full sm:w-auto sm:px-8" disabled={mutation.isPending}>
        {mutation.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
        Send message
      </Button>
    </form>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </Label>
      {children}
      {hint && !error && <p className="text-xs text-cool-grey">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
