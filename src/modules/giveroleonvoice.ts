//
// GiveRoleOnVoice module
//

import type { Client } from "discord.js";
import { config } from "../index.js";

export const name = "GiveRoleOnVoice";

export async function load(client: Client) {
    const roleOnVoiceChannels: string[] = config.roleOnVoiceChannels;

    client.on('voiceStateUpdate', (oldState, newState) => {
        if (newState.channel && roleOnVoiceChannels[newState.channel.name as any] !== null) {
            const role = newState.channel.guild.roles.cache.find(role => role.name === roleOnVoiceChannels[newState.channel?.name as any]);

            if (role) {
                newState.member?.roles.add(role);
                return;
            }
        }

        if (oldState.channel && roleOnVoiceChannels[oldState.channel.name as any] !== null) {
            const role = oldState.channel.guild.roles.cache.find(role => role.name === roleOnVoiceChannels[oldState.channel?.name as any]);

            if (role) oldState.member?.roles.remove(role);
        }
    });
}