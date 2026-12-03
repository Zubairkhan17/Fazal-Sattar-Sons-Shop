"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Power, Save } from "lucide-react";
import { toast } from "sonner";
import type { BusinessSettings, ExpenseCategory, RiceMarka } from "@/types/database";
import { updateBusinessSettingsAction } from "@/actions/settings";
import {
  createExpenseCategoryAction,
  toggleExpenseCategoryAction,
} from "@/actions/expenses";
import { MarkasManager } from "@/components/modules/markas/markas-manager";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

export function SettingsView({
  settings,
  markas,
  categories,
}: {
  settings: BusinessSettings | null;
  markas: RiceMarka[];
  categories: ExpenseCategory[];
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [businessName, setBusinessName] = useState(
    settings?.business_name ?? "Fazal Sattar & Sons"
  );
  const [tagline, setTagline] = useState(
    settings?.tagline ?? "Wholesale & Retail Rice Merchants"
  );
  const [phone, setPhone] = useState(settings?.phone ?? "");
  const [address, setAddress] = useState(settings?.address ?? "");
  const [lowThreshold, setLowThreshold] = useState(
    String(settings?.default_low_stock_threshold ?? 20)
  );
  const [newCategory, setNewCategory] = useState("");

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await updateBusinessSettingsAction({
        business_name: businessName,
        tagline,
        phone,
        address,
        default_low_stock_threshold: Number(lowThreshold || 20),
      });
      if (!res.success) {
        toast.error(res.error ?? "Failed to update settings.");
        return;
      }
      toast.success("Business settings saved.");
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategory.trim()) return;
    setSaving(true);
    try {
      const res = await createExpenseCategoryAction({ name: newCategory });
      if (!res.success) {
        toast.error(res.error ?? "Failed to add category.");
        return;
      }
      toast.success("Category added.");
      setNewCategory("");
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCategory = async (cat: ExpenseCategory) => {
    const res = await toggleExpenseCategoryAction(cat.id, !cat.is_active);
    if (!res.success) {
      toast.error(res.error ?? "Failed to update category.");
      return;
    }
    toast.success(`${cat.name} ${cat.is_active ? "disabled" : "enabled"}.`);
    router.refresh();
  };

  return (
    <Tabs defaultValue="business">
      <TabsList>
        <TabsTrigger value="business">Business Profile</TabsTrigger>
        <TabsTrigger value="markas">Rice Markas</TabsTrigger>
        <TabsTrigger value="categories">Expense Categories</TabsTrigger>
      </TabsList>

      <TabsContent value="business">
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Business Information</CardTitle>
            <CardDescription>
              Displayed on printed Sales Invoices, Payment Receipts, and Khata ledgers.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveBusiness} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="biz-name">Business Name</Label>
                <Input
                  id="biz-name"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="biz-tagline">Tagline</Label>
                <Input
                  id="biz-tagline"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="biz-phone">Phone Number</Label>
                  <Input
                    id="biz-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0300-XXXXXXX"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="biz-thresh">Default Low Stock Threshold (Bags)</Label>
                  <Input
                    id="biz-thresh"
                    type="number"
                    min={0}
                    step={1}
                    value={lowThreshold}
                    onChange={(e) => setLowThreshold(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="biz-addr">Shop / Mandi Address</Label>
                <Input
                  id="biz-addr"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>

              <div className="rounded-lg bg-slate-50 p-3 text-xs text-muted-foreground">
                Unit Rule: <strong>1 Bori (Bag) = 20 KG</strong> (Standard across all inventory,
                purchases, and sales).
              </div>

              <Button type="submit" disabled={saving}>
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Settings"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="markas">
        <MarkasManager markas={markas} />
      </TabsContent>

      <TabsContent value="categories">
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Manage Expense Categories</CardTitle>
            <CardDescription>
              Add or disable categories used in Expense Management.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleAddCategory} className="flex gap-2">
              <Input
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="New category name (e.g. Fuel)"
              />
              <Button type="submit" disabled={saving}>
                <Plus className="h-4 w-4" />
                Add
              </Button>
            </form>

            <div className="divide-y divide-border rounded-lg border border-border">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between px-4 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{cat.name}</span>
                    <Badge variant={cat.is_active ? "success" : "secondary"}>
                      {cat.is_active ? "Active" : "Disabled"}
                    </Badge>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => handleToggleCategory(cat)}
                  >
                    <Power className="h-4 w-4" />
                    {cat.is_active ? "Disable" : "Enable"}
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
