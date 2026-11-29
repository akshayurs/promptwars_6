"use client";

import type { ReactElement } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ErrorReference } from "@/components/ui/ErrorReference";
import { PageHeading } from "@/components/PageHeading";
import { CARD_PADDED } from "@/components/ui/styles";
import { APP_NAME } from "@/lib/messages";

type ErrorPageProps = Readonly<{ error: unknown; retry: () => void }>;

export default function ErrorPage({ error, retry }: ErrorPageProps): ReactElement {
  return (
    <section className={`${CARD_PADDED} mx-auto flex w-full max-w-xl flex-col gap-4`}>
      <title>{`Something went wrong · ${APP_NAME}`}</title>
      <PageHeading>Something went wrong</PageHeading>
      <Alert tone="error">The page could not be displayed. Your saved plan is unaffected.</Alert>
      <ErrorReference error={error} />
      <Button onClick={retry} className="self-start">
        Try again
      </Button>
    </section>
  );
}
