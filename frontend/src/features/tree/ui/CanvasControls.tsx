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

const viewportAnimation = {
  duration: 450,
  interpolate: "smooth" as const,
};

interface CanvasControlsProps {
  sessionPersonId: string;
  sessionPersonName: string;
  generationLimit: GenerationLimit;
  onGenerationLimitChange: (limit: GenerationLimit) => void;
  onFocusSessionPerson: () => void;
}

const generationOptions = [
  { label: "2", value: "2" },
  { label: "3", value: "3" },
  { label: "4", value: "4" },
  { label: "Все", value: "all" },
];

export function CanvasControls({
  sessionPersonId,
  sessionPersonName,
  generationLimit,
  onGenerationLimitChange,
  onFocusSessionPerson,
}: CanvasControlsProps) {
  const flow = useReactFlow();

  const focusSessionPerson = () => {
    onFocusSessionPerson();
    const sessionNode = flow.getNode(sessionPersonId);
    if (!sessionNode) return;

    const width = sessionNode.measured?.width ?? sessionNode.width ?? 280;
    const height = sessionNode.measured?.height ?? sessionNode.height ?? 128;

    flow.setCenter(
      sessionNode.position.x + width / 2,
      sessionNode.position.y + height / 2,
      { ...viewportAnimation, zoom: flow.getZoom() },
    );
  };

  return (
    <Panel position="bottom-left" className={styles.panel}>
      <Paper withBorder shadow="sm" p={4} radius="md">
        <Group gap={2}>
          <Tooltip label={`Ко мне (${sessionPersonName})`}>
            <ActionIcon
              variant="light"
              aria-label="Показать пользователя сессии"
              onClick={focusSessionPerson}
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
                  Поколения предков выбранного человека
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
              onClick={() => flow.zoomOut(viewportAnimation)}
            >
              <IconMinus size={18} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Увеличить">
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label="Увеличить"
              onClick={() => flow.zoomIn(viewportAnimation)}
            >
              <IconPlus size={18} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Показать всё дерево">
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label="Показать всё дерево"
              onClick={() =>
                flow.fitView({ padding: 0.18, ...viewportAnimation })
              }
            >
              <IconFocusCentered size={18} />
            </ActionIcon>
          </Tooltip>
        </Group>
      </Paper>
    </Panel>
  );
}
