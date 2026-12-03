import { ViewTransition } from "react";
import { HohoExperience } from "@/components/hoho-experience";

export default function Home() {
  return (
    <ViewTransition enter="route-fade" exit="route-fade" default="none">
      <HohoExperience mode="owner" />
    </ViewTransition>
  );
}
