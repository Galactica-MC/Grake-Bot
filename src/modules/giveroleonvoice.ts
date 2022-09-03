//
// GiveRoleOnVoice module
//

import type { Client } from "discord.js";
import { config } from "../index.js";

export const name = "GiveRoleOnVoice";

export async function load(client: Client) {
    const roleOnVoiceChannels: string[] = config.roleOnVoiceChannels;

    client.on('voiceStateUpdate', (oldState, newState) => {
        if (newState.channel && newState.member && roleOnVoiceChannels[newState.channel.name as any]) {
            if (newState.member.user.bot) return;

            const name = newState.channel.name;

            const role = newState.channel.guild.roles.cache.find(role => role.name === roleOnVoiceChannels[name as any]);

            if (role) {
                newState.member!.roles.add(role);
                return;
            }
        }

        if (oldState.channel && oldState.member && roleOnVoiceChannels[oldState.channel.name as any]) {
            const name = oldState.channel.name;

            const role = oldState.channel.guild.roles.cache.find(role => role.name === roleOnVoiceChannels[name as any]);

            if (role)
                oldState.member.roles.remove(role);
        }
    });
}