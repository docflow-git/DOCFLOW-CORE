import { Column, CreateDateColumn, Entity, PrimaryColumn, UpdateDateColumn } from "typeorm";

export type ProductStatus = "active" | "coming_soon" | "retired";
export type ProductCategory = "compliance" | "finance" | "sales" | "operations";

@Entity({ name: "products" })
export class Product {
  @PrimaryColumn({ type: "text" }) code!: string;
  @Column({ type: "text" }) name!: string;
  @Column({ type: "text" }) tagline!: string;
  @Column({ type: "text" }) category!: ProductCategory;
  @Column({ name: "icon_url", type: "text", nullable: true }) iconUrl!: string | null;
  @Column({ name: "app_url", type: "text" }) appUrl!: string;
  @Column({ name: "internal_api_url", type: "text", nullable: true }) internalApiUrl!: string | null;
  @Column({ name: "keycloak_client_id", type: "text", nullable: true }) keycloakClientId!: string | null;
  /** Keycloak service client of the product's backend (token azp on /v1/internal/*). Set by migration, not through the admin form. */
  @Column({ name: "api_client_id", type: "text", nullable: true }) apiClientId!: string | null;
  @Column({ type: "text", default: "coming_soon" }) status!: ProductStatus;
  @Column({ name: "sort_order", type: "int", default: 100 }) sortOrder!: number;
  @Column({ name: "default_trial_days", type: "int", default: 0 }) defaultTrialDays!: number;
  @Column({ name: "requires_verified_trn", type: "boolean", default: false }) requiresVerifiedTrn!: boolean;
  @Column({ name: "feature_schema", type: "jsonb", default: {} }) featureSchema!: Record<string, unknown>;
  @Column({ type: "int", default: 1 }) version!: number;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" }) createdAt!: Date;
  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" }) updatedAt!: Date;
}
