import {
  ActionIcon,
  Group,
  Paper,
  Popover,
  SegmentedControl,
  Stack,
  Text,
  Tooltip,
} from "@mantine/core";
import {
  IconFilter,
  IconFocusCentered,
  IconMinus,
  IconPlus,
  IconUser,
} from "@tabler/icons-react";
import { Panel, useReactFlow } from "@xyflow/react";

import type { GenerationLimit } from "../lib/filterGenerations";
import styles from "./CanvasControls.module.css";

interface CanvasControlsProps {
  rootPersonId: string;
  rootPersonName: string;
  generationLimit: GenerationLimit;
  onGenerationLimitChange: (limit: GenerationLimit) => void;
}

const generationOptions = [
  { label: "1", value: "1" },
  { label: "2", value: "2" },
  { label: "3", value: "3" },
  { label: "4", value: "4" },
  { label: "Все", value: "all" },
];

export function CanvasControls({
  rootPersonId,
  rootPersonName,
  generationLimit,
  onGenerationLimitChange,
}: CanvasControlsProps) {
  const flow = useReactFlow();

  const focusRootPerson = () => {
    const rootNode = flow.getNode(rootPersonId);
    if (!rootNode) return;

    const width = rootNode.measured?.width ?? rootNode.width ?? 280;
    const height = rootNode.measured?.height ?? rootNode.height ?? 128;

    flow.setCenter(
      rootNode.position.x + width / 2,
      rootNode.position.y + height / 2,
      { zoom: 1, duration: 300 },
    );
  };

  return (
    <Panel position="bottom-left" className={styles.panel}>
      <Paper withBorder shadow="sm" p={4} radius="md">
        <Group gap={2}>
          <Tooltip label={`Ко мне (${rootPersonName})`}>
            <ActionIcon
              variant="light"
              aria-label="Показать корневого человека"
              onClick={focusRootPerson}
            >
              <IconUser size={18} />
            </ActionIcon>
          </Tooltip>
          <Popover position="top-start" shadow="md" width={310}>
            <Popover.Target>
              <Tooltip label="Количество поколений">
                <ActionIcon
                  variant="light"
                  aria-label="Выбрать количество поколений"
                >
                  <IconFilter size={18} />
                </ActionIcon>
              </Tooltip>
            </Popover.Target>
            <Popover.Dropdown>
              <Stack gap="sm">
                <Text size="sm" fw={600}>
                  Поколения выше и ниже главного человека
                </Text>
                <SegmentedControl
                  fullWidth
                  data={generationOptions}
                  value={
                    generationLimit === null ? "all" : String(generationLimit)
                  }
                  onChange={(value) =>
                    onGenerationLimitChange(
                      value === "all"
                        ? null
                        : (Number(value) as Exclude<GenerationLimit, null>),
                    )
                  }
                />
              </Stack>
            </Popover.Dropdown>
          </Popover>
          <Tooltip label="Уменьшить">
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label="Уменьшить"
              onClick={() => flow.zoomOut()}
            >
              <IconMinus size={18} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Увеличить">
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label="Увеличить"
              onClick={() => flow.zoomIn()}
            >
              <IconPlus size={18} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Показать всё дерево">
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label="Показать всё дерево"
              onClick={() => flow.fitView({ padding: 0.18, duration: 300 })}
            >
              <IconFocusCentered size={18} />
            </ActionIcon>
          </Tooltip>
        </Group>
      </Paper>
    </Panel>
  );
}
