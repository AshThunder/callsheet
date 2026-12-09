"use client";

import { useState } from "react";
import { ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Coin } from "@/lib/cmc";
import { fmt } from "@/lib/format";

export function CoinPicker({ coins, value, onChange }: { coins: Coin[]; value: number; onChange: (id: number) => void }) {
  const [open, setOpen] = useState(false);
  const coin = coins.find((c) => c.id === value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button id="coin" variant="outline" role="combobox" aria-expanded={open} className="h-12 w-full justify-between px-3 text-base" disabled={!coins.length} />
        }
      >
        {coin ? (
          <span className="flex items-center gap-2">
            <span className="font-semibold">{coin.symbol}</span>
            <span className="text-muted-foreground">{coin.name}</span>
          </span>
        ) : (
          <span className="text-muted-foreground">Loading top 20…</span>
        )}
        <ChevronsUpDown className="opacity-60" />
      </PopoverTrigger>
      <PopoverContent className="w-(--anchor-width) p-0" align="start">
        <Command>
          <CommandInput placeholder="Search top 20…" />
          <CommandList>
            <CommandEmpty>No coin found.</CommandEmpty>
            <CommandGroup>
              {coins.map((c) => (
                <CommandItem key={c.id} value={`${c.symbol} ${c.name}`} data-checked={c.id === value} onSelect={() => { onChange(c.id); setOpen(false); }} className="min-h-11">
                  <span className="w-12 font-semibold">{c.symbol}</span>
                  <span className="truncate text-muted-foreground">{c.name}</span>
                  <span className="num ml-auto text-xs text-muted-foreground">${fmt(c.price)}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
