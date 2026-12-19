// @vitest-environment jsdom
import * as React from "react";
import { act } from "react";
import { createRoot, Root } from "react-dom/client";
import Editor from "./index";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as any).ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

let container: HTMLElement;
let root: Root;
const errors: unknown[][] = [];

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  errors.length = 0;
  vi.spyOn(console, "error").mockImplementation((...args) => {
    errors.push(args);
  });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

const mount = async (props: Partial<React.ComponentProps<typeof Editor>>) => {
  const ref = React.createRef<Editor>();
  await act(async () => {
    root.render(<Editor ref={ref} {...props} />);
  });
  return ref;
};

test("mounts under React 19 without warnings and renders markdown", async () => {
  await mount({
    defaultValue: "# Title\n\nhello **world**\n\n:::tip\nnote\n:::",
  });
  expect(container.querySelector("h1")?.textContent).toContain("Title");
  expect(container.querySelector("strong")?.textContent).toBe("world");
  // notice icon is rendered synchronously without a secondary React root
  expect(container.querySelector(".notice-block .icon svg")).not.toBeNull();
  expect(errors).toEqual([]);
});

test("value() round-trips and does not append a trailing empty paragraph", async () => {
  const ref = await mount({ defaultValue: "- a\n- b" });
  expect(ref.current!.value()).toBe("* a\n* b");
});

test("node views (images) render as portals and are cleaned up on unmount", async () => {
  const ref = await mount({
    defaultValue: "![alt text](https://example.com/a.png)",
  });
  const editor = ref.current!;
  expect(editor.nodeViewPortals.size).toBeGreaterThan(0);
  expect(container.querySelector(".image img")?.getAttribute("alt")).toBe(
    "alt text"
  );

  await act(async () => root.unmount());
  expect(editor.nodeViewPortals.size).toBe(0);
  expect(errors).toEqual([]);
  root = createRoot(container);
});

test("hard breaks are preserved when typing/serialising", async () => {
  const ref = await mount({ defaultValue: "line one  \nline two" });
  expect(ref.current!.value()).toBe("line one\\\nline two");
});

test("works under React.StrictMode (double mount/unmount)", async () => {
  const ref = React.createRef<Editor>();
  await act(async () => {
    root.render(
      <React.StrictMode>
        <Editor
          ref={ref}
          defaultValue={"![a](https://example.com/a.png)\n\ntext"}
        />
      </React.StrictMode>
    );
  });
  expect(container.querySelectorAll(".ProseMirror").length).toBe(1);
  expect(container.querySelectorAll(".image img").length).toBe(1);
  expect(ref.current!.value()).toContain("text");
  expect(errors).toEqual([]);
});

describe("code block language menu", () => {
  const menu = () =>
    [...container.querySelectorAll<HTMLSelectElement>(".code-block select")].map(
      select => select.value
    );

  test("aliases select the matching language and keep the fence text", async () => {
    const markdown = "```js\na\n```\n\n```yml\nb: 1\n```\n\n```sh\nls\n```";
    const ref = await mount({ defaultValue: markdown });
    expect(menu()).toEqual(["javascript", "yaml", "bash"]);
    expect(ref.current!.value()).toBe(markdown);
  });

  test("canonical names, no language and unlisted languages", async () => {
    await mount({ defaultValue: "```typescript\na\n```\n\n```\nb\n```\n\n```mermaid\nc\n```" });
    expect(menu()).toEqual(["typescript", "", "mermaid"]);
    const unlisted = container.querySelectorAll(".code-block select")[2];
    expect(unlisted.querySelector("option:checked")?.textContent).toBe("mermaid");
  });
});
