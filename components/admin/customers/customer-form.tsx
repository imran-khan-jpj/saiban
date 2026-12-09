"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

import { Button } from "@/components/ui/button";
import { DialogBody, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn, CURRENCY_PREFIX } from "@/lib/utils";
import { mapCustomerToBusinessFields } from "@/lib/customer-utils";
import type { Customer } from "@/app/api/customers/use-get-all";

const customerFormSchema = z.object({
  businessName: z
    .string()
    .trim()
    .min(2, "Business / clinic name must be at least 2 characters"),
  contactPerson: z
    .string()
    .trim()
    .min(2, "Contact person must be at least 2 characters")
    .optional()
    .or(z.literal("")),
  city: z
    .string()
    .trim()
    .min(2, "City must be at least 2 characters")
    .optional()
    .or(z.literal("")),
  email: z.string().email("Invalid email address").optional().or(z.literal("")),
  phoneNumber: z
    .string()
    .min(10, "Phone number must be at least 10 characters")
    .optional()
    .or(z.literal("")),
  streetAddress: z
    .string()
    .min(5, "Address must be at least 5 characters")
    .optional()
    .or(z.literal("")),
  state: z
    .string()
    .min(2, "State must be at least 2 characters")
    .optional()
    .or(z.literal("")),
  note: z
    .string()
    .max(2000, "Note cannot exceed 2000 characters")
    .optional(),
  balanceAdjustment: z
    .object({
      amount: z.number().min(0, "Amount cannot be negative").optional(),
      direction: z.enum(["customer_owes", "we_owe_customer"]),
      note: z.string().optional(),
    })
    .optional(),
});

type CustomerFormValues = z.infer<typeof customerFormSchema>;

export type CustomerFormPayload = {
  firstName: string;
  lastName?: string;
  phoneNumber?: string;
  email?: string;
  streetAddress?: string;
  city?: string;
  state?: string;
  note?: string;
  balanceAdjustment?: {
    amount?: number;
    direction: "customer_owes" | "we_owe_customer";
    note?: string;
  };
};

interface CustomerFormProps {
  customer?: Customer | null;
  onSubmit: (data: CustomerFormPayload) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

interface SectionProps {
  title: string;
  description?: string;
  children: React.ReactNode;
}

function Section({ title, description, children }: SectionProps) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold tracking-tight text-foreground">
          {title}
        </h3>
        {description && (
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        )}
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

interface FieldProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}

function Field({
  id,
  label,
  required,
  error,
  hint,
  children,
  className,
}: FieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label
        htmlFor={id}
        className="flex items-center gap-1 text-xs font-medium text-foreground"
      >
        {label}
        {required && <span className="text-destructive">*</span>}
      </Label>
      {children}
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

export function CustomerForm({
  customer,
  onSubmit,
  onCancel,
  isSubmitting = false,
}: CustomerFormProps) {
  const mappedExisting = React.useMemo(
    () => (customer ? mapCustomerToBusinessFields(customer) : null),
    [customer],
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    control,
  } = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues:
      customer && mappedExisting
        ? {
            businessName: mappedExisting.businessName,
            contactPerson: mappedExisting.contactPerson,
            city: mappedExisting.city,
            email: customer.email ?? "",
            phoneNumber: customer.phoneNumber ?? "",
            streetAddress: customer.streetAddress ?? "",
            state: customer.state ?? "",
            note: customer.note ?? "",
          }
        : {
            businessName: "",
            contactPerson: "",
            city: "",
            email: "",
            phoneNumber: "",
            streetAddress: "",
            state: "",
            note: "",
            balanceAdjustment: {
              amount: 0,
              direction: "customer_owes",
            },
          },
  });

  const handleFormSubmit = (data: CustomerFormValues) => {
    const formData: CustomerFormPayload = {
      firstName: data.businessName.trim(),
    };
    const trimmedContact = (data.contactPerson ?? "").trim();
    if (trimmedContact) {
      formData.lastName = trimmedContact;
    } else if (customer && customer.lastName?.trim()) {
      formData.lastName = "";
    }

    const trimmedCity = (data.city ?? "").trim();
    if (trimmedCity) {
      formData.city = trimmedCity;
    } else if (customer && customer.city?.trim()) {
      formData.city = "";
    }

    if (data.email?.trim()) formData.email = data.email.trim();
    if (data.phoneNumber?.trim()) formData.phoneNumber = data.phoneNumber.trim();
    if (data.streetAddress?.trim()) {
      formData.streetAddress = data.streetAddress.trim();
    }
    if (data.state?.trim()) formData.state = data.state.trim();
    // Always send note (trimmed) so it can be set on create and cleared on edit.
    formData.note = (data.note ?? "").trim();
    if (
      data.balanceAdjustment?.amount &&
      !isNaN(data.balanceAdjustment.amount) &&
      data.balanceAdjustment.amount > 0
    ) {
      formData.balanceAdjustment = data.balanceAdjustment;
    }

    onSubmit(formData);
    if (!customer) reset();
  };

  return (
    <form
      onSubmit={handleSubmit(handleFormSubmit)}
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
      autoComplete="on"
    >
      <DialogBody className="space-y-6">
        {/* Identity */}
        <Section
          title="Business & identity"
          description="Clinic or store name is required. Contact person and city are optional."
        >
          <Field
            id="businessName"
            label="Business / Clinic Name"
            required
            error={errors.businessName?.message}
          >
            <Input
              id="businessName"
              placeholder="e.g. Abbas Homeo Store"
              autoComplete="organization"
              error={!!errors.businessName}
              {...register("businessName")}
            />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              id="contactPerson"
              label="Contact Person"
              error={errors.contactPerson?.message}
            >
              <Input
                id="contactPerson"
                placeholder="e.g. Dr. Abbas (optional)"
                autoComplete="name"
                error={!!errors.contactPerson}
                {...register("contactPerson")}
              />
            </Field>
            <Field id="city" label="City" error={errors.city?.message}>
              <Input
                id="city"
                placeholder="e.g. Khanewal"
                autoComplete="address-level2"
                error={!!errors.city}
                {...register("city")}
              />
            </Field>
          </div>
        </Section>

        <div className="border-t" />

        {/* Contact */}
        <Section
          title="Contact"
          description="How to reach this customer. All fields are optional."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="email" label="Email" error={errors.email?.message}>
              <Input
                id="email"
                type="email"
                placeholder="purchase@clinic.com.pk"
                autoComplete="email"
                error={!!errors.email}
                {...register("email")}
              />
            </Field>
            <Field
              id="phoneNumber"
              label="Phone number"
              error={errors.phoneNumber?.message}
            >
              <Input
                id="phoneNumber"
                placeholder="+92-300-9876543"
                autoComplete="tel"
                error={!!errors.phoneNumber}
                {...register("phoneNumber")}
              />
            </Field>
          </div>
        </Section>

        <div className="border-t" />

        {/* Address */}
        <Section
          title="Address"
          description="Where to ship orders or deliver invoices."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              id="streetAddress"
              label="Street address"
              error={errors.streetAddress?.message}
            >
              <Input
                id="streetAddress"
                placeholder="Shop 12, Main Bazaar"
                autoComplete="street-address"
                error={!!errors.streetAddress}
                {...register("streetAddress")}
              />
            </Field>
            <Field
              id="state"
              label="State / province"
              error={errors.state?.message}
            >
              <Input
                id="state"
                placeholder="Punjab"
                autoComplete="address-level1"
                error={!!errors.state}
                {...register("state")}
              />
            </Field>
          </div>
        </Section>

      <div className="border-t" />

      {/* Customer note */}
      <Section
        title="Note"
        description="Optional. Any important context or information about this customer."
      >
        <Field id="note" label="Note" error={errors.note?.message}>
          <Textarea
            id="note"
            placeholder="e.g. Prefers delivery after 5pm. Verbal discount agreed with owner."
            className={cn(errors.note && "border-destructive")}
            {...register("note")}
          />
        </Field>
      </Section>

      {!customer && (
        <>
          <div className="border-t" />

          {/* Opening balance */}
          <Section
            title="Opening balance"
            description="Optional. Carry over a balance from a previous ledger when adding the customer."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                id="balanceAmount"
                label="Amount"
                error={errors.balanceAdjustment?.amount?.message}
              >
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
                    {CURRENCY_PREFIX}
                  </span>
                  <Input
                    id="balanceAmount"
                    type="number"
                    placeholder="1500"
                    className="pl-12"
                    error={!!errors.balanceAdjustment?.amount}
                    {...register("balanceAdjustment.amount", {
                      valueAsNumber: true,
                    })}
                  />
                </div>
              </Field>

              <Field
                id="balanceDirection"
                label="Direction"
                error={errors.balanceAdjustment?.direction?.message}
              >
                <Controller
                  name="balanceAdjustment.direction"
                  control={control}
                  defaultValue="customer_owes"
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger
                        id="balanceDirection"
                        className={cn(
                          errors.balanceAdjustment?.direction &&
                            "border-destructive",
                        )}
                      >
                        <SelectValue placeholder="Select direction" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="customer_owes">
                          Due payment
                        </SelectItem>
                        <SelectItem value="we_owe_customer">
                          Advance payment
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
            </div>

            <Field
              id="balanceNote"
              label="Opening balance note"
              error={errors.balanceAdjustment?.note?.message}
            >
              <Textarea
                id="balanceNote"
                placeholder="Opening balance from previous ledger"
                className={cn(
                  errors.balanceAdjustment?.note && "border-destructive",
                )}
                {...register("balanceAdjustment.note")}
              />
            </Field>
          </Section>
        </>
      )}

      </DialogBody>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <span className="flex items-center gap-2">
              <Spinner className="size-4" />
              Saving…
            </span>
          ) : (
            <span>{customer ? "Save changes" : "Create customer"}</span>
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}
