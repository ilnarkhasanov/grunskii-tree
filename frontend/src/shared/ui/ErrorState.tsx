import { Alert, Button, Center, Stack, Text } from "@mantine/core";
import { IconAlertCircle } from "@tabler/icons-react";

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <Center h="100%" p="md">
      <Alert
        color="red"
        icon={<IconAlertCircle size={20} />}
        title="Не удалось загрузить дерево"
        maw={520}
      >
        <Stack gap="sm">
          <Text size="sm">{message}</Text>
          {onRetry && (
            <Button variant="light" color="red" onClick={onRetry}>
              Повторить
            </Button>
          )}
        </Stack>
      </Alert>
    </Center>
  );
}
