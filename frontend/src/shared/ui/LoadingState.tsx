import { Center, Loader, Stack, Text } from "@mantine/core";

export function LoadingState({
  label = "Загружаем дерево…",
}: {
  label?: string;
}) {
  return (
    <Center h="100%">
      <Stack align="center" gap="sm">
        <Loader color="forest" />
        <Text c="dimmed" size="sm">
          {label}
        </Text>
      </Stack>
    </Center>
  );
}
