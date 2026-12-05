import { OptionTile } from "@/components/ui/OptionTile";
import { Screen } from "@/components/ui/Screen";
import type { Shell, StaffChoice, StaffDTO } from "./types";

type Props = {
  shell: Shell;
  staff: StaffDTO[]; // active staff who offer the chosen service, owner's order
  onPick: (staffId: StaffChoice) => void;
  onBack: () => void;
};

// Step 2 (spec 3.1): "Anyone" first, then each person. Skipped when only one person
// offers the service.
export function StaffStep({ shell, staff, onPick, onBack }: Props) {
  return (
    <Screen {...shell} title="Who would you like?" onBack={onBack}>
      <div className="flex flex-col gap-3">
        <OptionTile label="Anyone" detail="First available" onClick={() => onPick("any")} />
        {staff.map((person) => (
          <OptionTile key={person.id} label={person.name} onClick={() => onPick(person.id)} />
        ))}
      </div>
    </Screen>
  );
}
