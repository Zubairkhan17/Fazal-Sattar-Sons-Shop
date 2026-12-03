import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface ModulePlaceholderProps {
  title: string;
  description: string;
  phase: string;
}

export function ModulePlaceholder({ title, description, phase }: ModulePlaceholderProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">
          Scheduled for implementation in <span className="font-semibold text-foreground">{phase}</span>.
        </p>
      </CardContent>
    </Card>
  );
}
