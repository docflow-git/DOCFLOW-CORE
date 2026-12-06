import type { KcContext } from "../KcContext";
import type { I18n } from "../i18n";

export type PageProps<PageId extends KcContext["pageId"]> = {
  kcContext: Extract<KcContext, { pageId: PageId }>;
  i18n: I18n;
};
