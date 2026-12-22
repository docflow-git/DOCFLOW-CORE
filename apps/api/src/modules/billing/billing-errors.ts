import { ConflictException, ForbiddenException, NotFoundException, UnprocessableEntityException } from "@nestjs/common";

/** Every billing refusal carries a stable `code` the Store can switch on, and a message a customer can read. */
export const unprocessable = (code: string, message: string, extra: object = {}) => new UnprocessableEntityException({ message, code, ...extra });
export const conflict = (code: string, message: string, extra: object = {}) => new ConflictException({ message, code, ...extra });
export const notFound = (message: string) => new NotFoundException(message);
/** Same body for an unknown id and someone else's id, so ids cannot be probed. */
export const notYours = () => new ForbiddenException({ message: "You can only use billing for an organisation you own", code: "NOT_AN_OWNER" });
