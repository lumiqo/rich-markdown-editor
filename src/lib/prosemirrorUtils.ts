/**
 * Small, typed set of ProseMirror helpers used by the editor. These replace the
 * unmaintained `prosemirror-utils` package (peer-capped at prosemirror-tables 0.9
 * and shipping an old, duplicated ProseMirror dependency tree). Semantics follow
 * the original functions where the editor relied on them.
 */
import { NodeSelection, Selection, Transaction } from "prosemirror-state";
import {
  Node as ProsemirrorNode,
  NodeType,
  Schema,
  ResolvedPos,
} from "prosemirror-model";
import { CellSelection, TableMap, tableNodeTypes } from "prosemirror-tables";

export type NodeWithPos = { pos: number; node: ProsemirrorNode };
export type ContentNodeWithPos = NodeWithPos & { start: number; depth: number };
type Predicate = (node: ProsemirrorNode) => boolean;

// ---------------------------------------------------------------- selection

export const findParentNodeClosestToPos = (
  $pos: ResolvedPos,
  predicate: Predicate
): ContentNodeWithPos | undefined => {
  for (let i = $pos.depth; i > 0; i--) {
    const node = $pos.node(i);
    if (predicate(node)) {
      return { pos: $pos.before(i), start: $pos.start(i), depth: i, node };
    }
  }
  return undefined;
};

export const findParentNode =
  (predicate: Predicate) =>
  (selection: Selection): ContentNodeWithPos | undefined =>
    findParentNodeClosestToPos(selection.$from, predicate);

export const findSelectedNodeOfType =
  (nodeType: NodeType) =>
  (selection: Selection): ContentNodeWithPos | undefined => {
    if (
      selection instanceof NodeSelection &&
      selection.node.type === nodeType
    ) {
      return {
        node: selection.node,
        start: selection.$from.start(),
        pos: selection.$from.pos,
        depth: selection.$from.depth,
      };
    }
    return undefined;
  };

export const findDomRefAtPos = (
  position: number,
  domAtPos: (pos: number) => { node: Node; offset: number }
): HTMLElement | Node => {
  const dom = domAtPos(position);
  const node = dom.node.childNodes[dom.offset];

  if (dom.node.nodeType === Node.TEXT_NODE && dom.node.parentNode) {
    return dom.node.parentNode;
  }
  if (!node || node.nodeType === Node.TEXT_NODE) {
    return dom.node;
  }
  return node;
};

export const setTextSelection =
  (position: number, dir = 1) =>
  (tr: Transaction): Transaction => {
    const next = Selection.findFrom(tr.doc.resolve(position), dir, true);
    return next ? tr.setSelection(next) : tr;
  };

// -------------------------------------------------------------------- nodes

export const findChildren = (
  node: ProsemirrorNode,
  predicate: Predicate
): NodeWithPos[] => {
  const result: NodeWithPos[] = [];
  node.descendants((child, pos) => {
    if (predicate(child)) {
      result.push({ node: child, pos });
    }
  });
  return result;
};

export const findBlockNodes = (node: ProsemirrorNode): NodeWithPos[] =>
  findChildren(node, child => child.isBlock);

// ------------------------------------------------------------------- tables

const isTable = (node: ProsemirrorNode) => node.type.spec.tableRole === "table";

const findTable = findParentNode(isTable);

type CellRect = { left: number; right: number; top: number; bottom: number };

const cellsInRect = (
  selection: Selection,
  rect: (map: TableMap) => CellRect
) => {
  const table = findTable(selection);
  if (!table) return undefined;
  const map = TableMap.get(table.node);
  return map.cellsInRect(rect(map)).map(offset => {
    const pos = offset + table.start;
    return { pos, start: pos + 1, node: table.node.nodeAt(offset)! };
  });
};

export const getCellsInColumn = (index: number) => (selection: Selection) =>
  cellsInRect(selection, map =>
    index >= 0 && index < map.width
      ? { left: index, right: index + 1, top: 0, bottom: map.height }
      : { left: 0, right: 0, top: 0, bottom: 0 }
  );

export const getCellsInRow = (index: number) => (selection: Selection) =>
  cellsInRect(selection, map =>
    index >= 0 && index < map.height
      ? { left: 0, right: map.width, top: index, bottom: index + 1 }
      : { left: 0, right: 0, top: 0, bottom: 0 }
  );

const isRectSelected = (rect: CellRect, selection: CellSelection) => {
  const map = TableMap.get(selection.$anchorCell.node(-1));
  const start = selection.$anchorCell.start(-1);
  const selected = map.cellsInRect(
    map.rectBetween(
      selection.$anchorCell.pos - start,
      selection.$headCell.pos - start
    )
  );
  return map.cellsInRect(rect).every(cell => selected.indexOf(cell) !== -1);
};

const withMap = (
  selection: Selection,
  fn: (map: TableMap, selection: CellSelection) => boolean
) =>
  selection instanceof CellSelection
    ? fn(TableMap.get(selection.$anchorCell.node(-1)), selection)
    : false;

export const isColumnSelected = (index: number) => (selection: Selection) =>
  withMap(selection, (map, sel) =>
    isRectSelected(
      { left: index, right: index + 1, top: 0, bottom: map.height },
      sel
    )
  );

export const isRowSelected = (index: number) => (selection: Selection) =>
  withMap(selection, (map, sel) =>
    isRectSelected(
      { left: 0, right: map.width, top: index, bottom: index + 1 },
      sel
    )
  );

export const isTableSelected = (selection: Selection) =>
  withMap(selection, (map, sel) =>
    isRectSelected(
      { left: 0, right: map.width, top: 0, bottom: map.height },
      sel
    )
  );

const selectCells = (
  tr: Transaction,
  rect: (map: TableMap) => CellRect | undefined
) => {
  const table = findTable(tr.selection);
  if (!table) return tr;
  const map = TableMap.get(table.node);
  const r = rect(map);
  if (!r) return tr;
  const cells = map.cellsInRect(r);
  if (!cells.length) return tr;
  const $head = tr.doc.resolve(table.start + cells[0]);
  const $anchor = tr.doc.resolve(table.start + cells[cells.length - 1]);
  return tr.setSelection(new CellSelection($anchor, $head));
};

export const selectRow = (index: number) => (tr: Transaction) =>
  selectCells(tr, map =>
    index >= 0 && index < map.height
      ? { left: 0, right: map.width, top: index, bottom: index + 1 }
      : undefined
  );

export const selectColumn = (index: number) => (tr: Transaction) =>
  selectCells(tr, map =>
    index >= 0 && index < map.width
      ? { left: index, right: index + 1, top: 0, bottom: map.height }
      : undefined
  );

export const selectTable = (tr: Transaction) =>
  selectCells(tr, map => ({
    left: 0,
    right: map.width,
    top: 0,
    bottom: map.height,
  }));

export const createTable = (
  schema: Schema,
  rowsCount = 3,
  colsCount = 3,
  withHeaderRow = true
): ProsemirrorNode => {
  const types = tableNodeTypes(schema);
  const rows: ProsemirrorNode[] = [];
  for (let r = 0; r < rowsCount; r++) {
    const cellType = withHeaderRow && r === 0 ? types.header_cell : types.cell;
    const cells: ProsemirrorNode[] = [];
    for (let c = 0; c < colsCount; c++) {
      cells.push(cellType.createAndFill()!);
    }
    rows.push(types.row.createChecked(null, cells));
  }
  return types.table.createChecked(null, rows);
};

/**
 * Inserts an empty row at `rowIndex`. Cells copy the type and attributes
 * (e.g. column alignment) of the row at `templateIndex` - the header row is
 * never cloned as header cells; body cells are used instead.
 */
export const insertRowAt =
  (rowIndex: number, templateIndex: number = rowIndex - 1) =>
  (tr: Transaction): Transaction => {
    const table = findTable(tr.selection);
    if (!table) return tr;
    const { node } = table;
    if (rowIndex < 0 || rowIndex > node.childCount) return tr;

    const types = tableNodeTypes(node.type.schema);
    const template = node.child(
      Math.max(0, Math.min(templateIndex, node.childCount - 1))
    );
    const cells: ProsemirrorNode[] = [];
    template.forEach(cell => {
      if (cell.attrs.rowspan > 1) return;
      const type =
        cell.type.spec.tableRole === "header_cell" ? types.cell : cell.type;
      cells.push(type.createAndFill(cell.attrs)!);
    });

    let pos = table.start;
    for (let i = 0; i < rowIndex; i++) {
      pos += node.child(i).nodeSize;
    }
    return tr.insert(pos, types.row.create(template.attrs, cells));
  };
