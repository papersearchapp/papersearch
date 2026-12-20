import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  pixelBasedPreset,
  Tailwind,
  Text,
} from "react-email";

export interface EmailProps {
  url: string;
}

export function AccountEmail({
  url,
  title,
  description,
  action,
  footer,
}: EmailProps & {
  title: string;
  description: string;
  action: string;
  footer: string;
}) {
  return (
    <Html lang="en">
      <Tailwind config={{ presets: [pixelBasedPreset] }}>
        <Head />
        <Preview>{description}</Preview>
        <Body className="m-0 bg-[#faf9f7] font-sans text-[#292524]">
          <Container className="mx-auto max-w-[480px] px-6 py-10">
            <strong>papersearch</strong>
            <Heading className="text-2xl">{title}</Heading>
            <Text className="text-base leading-6">{description}</Text>
            <Button
              className="rounded-lg bg-[#bf400b] px-5 py-3 font-semibold text-white"
              href={url}
            >
              {action}
            </Button>
            <Text>
              If the button doesn’t work, copy this link into your browser.
            </Text>
            <Link className="break-all text-[#9a3412]" href={url}>
              {url}
            </Link>
            <Text className="text-[#57534e]">{footer}</Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}
