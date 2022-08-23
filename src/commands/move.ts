//
// move command
//

import { ChannelType, CommandInteraction, GuildMember } from "discord.js";
import { SlashCommandBuilder, SlashCommandIntegerOption } from "@discordjs/builders";
import { AudioPlayerStatus } from "@discordjs/voice";
import { newEmbed } from "../index.js";
import { canModifyQueue, queues } from "../modules/music.js";

export const category = "Musique";
export const hide = false;
export const perm = "";
export const data = new SlashCommandBuilder()
    .setName("move")
    .setDescription("Déplacer une chanson dans la file d'attente.")
    .addIntegerOption((builder: SlashCommandIntegerOption) => {
        return builder.setName("chanson")
            .setDescription("Le numéro de la position de la chanson à déplacer.")
            .setRequired(true);
    })
    .addIntegerOption((builder: SlashCommandIntegerOption) => {
        return builder.setName("destination")
            .setDescription("Le numéro de le position de destination.")
            .setRequired(true);
    });

export async function execute(interaction: CommandInteraction): Promise<any> {
    if (!interaction.isChatInputCommand()) return;
    
    try {
        if (!interaction.channel || interaction.channel.type === ChannelType.DM || !interaction.guild || !interaction.member) {
            return interaction.reply({
                embeds: [newEmbed("error", interaction.user, "Vous n'avez pas l'autorisation d'exécuter cette commande ici !")],
                ephemeral: false
            });
        }

        const queue = queues.get(interaction.guildId!);

        if (!queue || !queue.audioPlayer || queue.audioPlayer.state.status === AudioPlayerStatus.Idle || !queue.audioPlayer.state.resource)
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "La file d'attente est vide ❌")] });
        if (!canModifyQueue(interaction.member as GuildMember))
            return interaction.reply({ embeds: [newEmbed("error", interaction.user, "Vous devez être dans le même salon vocal que moi !")] });

        await interaction.deferReply();

        const oldPosition = interaction.options.getInteger('chanson')!;
        const newPosition = interaction.options.getInteger('destination')!;
    
        if (oldPosition < 1 || oldPosition > queue.tracks.length || newPosition < 1 || newPosition > queue.tracks.length || oldPosition == newPosition) {
          return await interaction.editReply({ embeds: [newEmbed("error", interaction.user, "Mauvaise utilisation !", "Veuillez utiliser des numéros de chanson valides.")] });
        }
    
        let track = queue.tracks[oldPosition - 1]!;
        array_move(queue.tracks, oldPosition - 1, newPosition - 1);
        
        interaction.editReply({ embeds: [newEmbed("success", interaction.user, '``' + track.title + "`` a été déplacé vers la position " + newPosition + " de la file d'attente.")] });
        
    } catch (error) { console.error(error); }
}

function array_move(arr: Array<any>, old_index: number, new_index: number) {
    if (new_index >= arr.length) {
        var k = new_index - arr.length + 1;
        while (k--) {
            arr.push(undefined);
        }
    }
    arr.splice(new_index, 0, arr.splice(old_index, 1)[0]);
    return arr;
};