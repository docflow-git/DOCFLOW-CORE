import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

export type UserStatus = "active" | "disabled" | "deleted";

/** Local profile of a Keycloak customer. Login lives in Keycloak; matched by `keycloak_sub` (never by id or email). */
@Entity({ name: "users" })
export class User {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ name: "keycloak_sub", type: "uuid" }) keycloakSub!: string;
  @Column({ type: "citext" }) email!: string;
  @Column({ name: "email_verified", type: "boolean", default: false }) emailVerified!: boolean;
  @Column({ name: "first_name", type: "text", nullable: true }) firstName!: string | null;
  @Column({ name: "last_name", type: "text", nullable: true }) lastName!: string | null;
  @Column({ type: "text", default: "en" }) locale!: string;
  @Column({ type: "text", default: "Asia/Dubai" }) timezone!: string;
  @Column({ type: "text", default: "active" }) status!: UserStatus;
  @Column({ name: "last_login_at", type: "timestamptz", nullable: true }) lastLoginAt!: Date | null;
  @Column({ name: "disabled_at", type: "timestamptz", nullable: true }) disabledAt!: Date | null;
  /** The organisation My Dashboard opens first. ON DELETE SET NULL; the API only accepts one the user owns. */
  @Column({ name: "default_organisation_id", type: "uuid", nullable: true }) defaultOrganisationId!: string | null;
  @Column({ name: "deleted_at", type: "timestamptz", nullable: true }) deletedAt!: Date | null;
  @Column({ type: "int", default: 1 }) version!: number;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" }) createdAt!: Date;
  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" }) updatedAt!: Date;
}
