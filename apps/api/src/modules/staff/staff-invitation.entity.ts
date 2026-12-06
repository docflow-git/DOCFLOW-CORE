import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

export type StaffRole = "platform_admin" | "support";
export type InvitationStatus = "pending" | "accepted" | "revoked";

@Entity({ name: "staff_invitations" })
export class StaffInvitation {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ type: "citext" }) email!: string;
  @Column({ type: "text" }) role!: StaffRole;
  @Column({ type: "text", default: "pending" }) status!: InvitationStatus;
  @Column({ name: "keycloak_user_id", type: "uuid" }) keycloakUserId!: string;
  @Column({ name: "invited_by_id", type: "uuid" }) invitedById!: string;
  @Column({ name: "invited_by_email", type: "citext", nullable: true }) invitedByEmail!: string | null;
  @Column({ name: "invited_by_name", type: "text", nullable: true }) invitedByName!: string | null;
  @CreateDateColumn({ name: "invited_at", type: "timestamptz" }) invitedAt!: Date;
  @Column({ name: "last_sent_at", type: "timestamptz", default: () => "now()" }) lastSentAt!: Date;
  @Column({ name: "send_count", type: "int", default: 1 }) sendCount!: number;
  @Column({ name: "accepted_at", type: "timestamptz", nullable: true }) acceptedAt!: Date | null;
  @Column({ name: "revoked_at", type: "timestamptz", nullable: true }) revokedAt!: Date | null;
  @Column({ type: "int", default: 1 }) version!: number;
  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" }) updatedAt!: Date;
}
